// 🏅 EL EXTRA DE CADA MES PARA EL STAFF, UNO POR ÁREA (26/12/2026). Dlx: «Si dale», a 1.000 Puntos de Tienda al mejor de cada
// área, sin votación. Las cuatro áreas, qué mide cada una y los empates: bot/staff_mes.py. Acá, el pago, el aviso y la lista.
//
//   · EL CICLO manda en el paquete del Pase `staff_mes: {activo, puntos, dia, mes, ev, con_org, areas: [{k, top: [{q, n, v}], ojo}], va}`:
//     el mes cerrado, y en `va` cómo va éste (nunca se paga: es para que Dlx lo mire antes).
//   · APAGADO (`activo: false`, datos/staff_mes.json): se guarda la lista para el Dashboard y nada más.
//   · EL PAGO: una vez por mes y área, aunque el ciclo lo mande cien veces y aunque después cambie quién va primero (una llave que
//     entró tarde). Dos llaves: la fila `(mes, area)` de `staff_mes`, que queda aunque esa persona pida que la olviden (sin eso
//     cobraría la siguiente), y la fila `extra:<mes>:<area>` de la billetera. No pasa por el tope semanal, que es de los drops.
//   · UN PREMIO POR PERSONA AL MES (`reparto()`): en el orden de `AREAS`, quien ya ganó una le deja la siguiente a quien va detrás.
//   · EL AVISO, a la campana y de ahí al hilo del buzón. 🔴 Nunca por DM. Uno por persona y mes, con todas sus áreas.
import * as MA from './mando.js';
const SNOW = /^[0-9]{5,25}$/;
const MES = /^[0-9]{4}-(0[1-9]|1[0-2])$/;
export const ESTADO = 'staff_mes';
export const AREAS = ['constante', 'llena', 'vuelve', 'jurado'];
export const NOMBRE = { constante: 'más constancia', llena: 'más gente en tus eventos', vuelve: 'tu gente vuelve', jurado: 'jurado más activo' };
export const TABLAS_QUIEN = ['staff_mes'];
const diaDe = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t));
const num = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const texto = (s, n) => String(s || '').replace(/[`<>@]/g, '').slice(0, n);
const veces = (n, uno, varios) => num(n) + ' ' + (n === 1 ? uno : varios);

export function tablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS staff_mes (mes TEXT NOT NULL, area TEXT NOT NULL, quien TEXT NOT NULL DEFAULT '', n TEXT NOT NULL DEFAULT '', "
    + "v TEXT NOT NULL DEFAULT '[]', puntos INTEGER NOT NULL DEFAULT 0, t INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (mes, area))");
}
/** El mes de antes del de ese instante, en hora del este. Pura. */
export function mesPasado(t) {
  const [a, m] = diaDe(t).split('-').map(Number);
  return m === 1 ? (a - 1) + '-12' : a + '-' + String(m - 1).padStart(2, '0');
}
/** «diciembre». Pura. */
export const nombreMes = (mes) => new Intl.DateTimeFormat('es', { timeZone: 'UTC', month: 'long' }).format(new Date(mes + '-15T12:00:00Z'));
/** Con qué número ganó: `tu` lo dice hablándole a esa persona; si no, para la lista de Dlx. Pura. */
export function detalle(k, v, tu = false) {
  const n = (i) => Number((v || [])[i]) || 0;
  if (k === 'constante') return tu ? 'ayudaste en ' + veces(n(1), 'día', 'días') + ' de ' + veces(n(0), 'semana', 'semanas')
    : veces(n(0), 'semana', 'semanas') + ', ' + veces(n(1), 'día', 'días') + ', ' + veces(n(2), 'evento', 'eventos');
  if (k === 'llena') return tu ? 'tus eventos juntaron el ' + n(0) + ' % del promedio del servidor'
    : n(0) + ' % del promedio de su servidor, ' + veces(n(1), 'evento', 'eventos') + ', ' + String(n(2)).replace('.', ',') + ' por evento';
  if (k === 'vuelve') {
    const p = n(1) ? Math.round((100 * n(0)) / n(1)) : 0;
    return tu ? 'volvió el ' + p + ' % de tu gente' : p + ' % (' + n(0) + ' de ' + n(1) + '), ' + veces(n(2), 'evento', 'eventos');
  }
  return tu ? 'votaste en ' + veces(n(0), 'batalla', 'batallas') : veces(n(0), 'batalla', 'batallas') + ' en ' + veces(n(1), 'día', 'días');
}
/** El aviso: `[título, cuerpo]`. `xs`: `[{area, v, puntos}]`, lo que ganó ese mes. Pura. */
export function aviso(mes, xs) {
  const cabe = (con) => 'Ganaste: ' + xs.map((x) => NOMBRE[x.area] + (con ? ' (' + detalle(x.area, x.v, true) + ')' : '')).join(', ') + '. ¡Gracias por sostener la Liga!';
  return ['🏅 Extra del staff de ' + nombreMes(mes) + ': +' + num(xs.reduce((a, x) => a + x.puntos, 0)) + ' Puntos de Tienda', cabe(true).length <= 240 ? cabe(true) : cabe(false)];
}

/** Quién se lleva cada área: `Map(área → persona del top)`, uno por persona al mes. `ya`: lo pagado, `[{area, quien}]`. Pura. */
export function reparto(areas, ya = []) {
  const out = new Map(), hechas = new Set(ya.map((x) => x.area)), con = new Set(ya.map((x) => x.quien).filter(Boolean));
  for (const a of areas) {
    const g = hechas.has(a.k) ? null : a.top.find((x) => !con.has(x.q));
    if (g) { out.set(a.k, g); con.add(g.q); }
  }
  return out;
}

function mesLimpio(d) {
  if (!d || typeof d !== 'object' || !MES.test(String(d.mes || ''))) return null;
  const de = new Map((Array.isArray(d.areas) ? d.areas : []).filter((a) => a && AREAS.includes(a.k)).map((a) => [a.k, a]));
  return { mes: String(d.mes), ev: Number(d.ev) || 0, con_org: Number(d.con_org) || 0,
    areas: AREAS.map((k) => { const a = de.get(k) || {}; return { k, ojo: texto(a.ojo, 200),
      top: (Array.isArray(a.top) ? a.top : []).filter((x) => x && SNOW.test(String(x.q))).slice(0, 5)
        .map((x) => ({ q: String(x.q), n: texto(x.n, 60), v: (Array.isArray(x.v) ? x.v : []).slice(0, 4).map((y) => Number(y) || 0) })) }; }) };
}
/** Lo que llega, revisado; `null` si está mal. Pura. */
export function limpio(d) {
  const r = mesLimpio(d);
  if (!r || !Number.isInteger(d.puntos) || d.puntos < 1 || d.puntos > 5000) return null;
  return Object.assign(r, { activo: d.activo === true, puntos: d.puntos, dia: Math.max(1, Math.min(28, Number(d.dia) || 2)), desde: MES.test(String(d.desde || '')) ? String(d.desde) : '',
    min_eventos: Number(d.min_eventos) || 0, min_votos: Number(d.min_votos) || 0, va: mesLimpio(d.va) });
}
const pagados = (o, mes) => o.sql.exec('SELECT area, quien, n, v, puntos FROM staff_mes WHERE mes = ?', mes).toArray()
  .map((x) => { let v = []; try { v = JSON.parse(x.v); } catch (e) { /* sin el detalle */ } return Object.assign({}, x, { v, puntos: Number(x.puntos) }); });

/** El paquete del ciclo. Guarda la lista y, prendido y desde el día `dia` del mes siguiente, paga lo que falte. `{pagados}` */
export function ciclo(o, d, ahora = Date.now(), dueno = '') {
  const est = limpio(d);
  if (!est) return { pagados: 0 };
  // 🎛️ el interruptor del Dashboard manda sobre el del paquete (bot/mando.js)
  const aj = o.ajustes ? o.ajustes()[MA.EXTRA] : undefined;
  if (typeof aj === 'boolean') est.activo = aj && (est.activo || String(est.mes) >= String(est.desde || '2026-12'));
  for (const m of [est, est.va]) if (m) for (const a of m.areas) a.top = a.top.filter((x) => x.q !== dueno);
  o.guardar(ESTADO, Object.assign({}, est, { t: ahora }));
  if (!est.activo || est.mes !== mesPasado(ahora) || Number(diaDe(ahora).slice(8)) < est.dia) return { pagados: 0 };
  const gana = reparto(est.areas, pagados(o, est.mes)), avisar = new Set();
  let n = 0;
  for (const a of est.areas) {
    const g = gana.get(a.k);
    if (!g) continue;
    const nuevo = o.sql.exec('INSERT OR IGNORE INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, ?, ?)', 'extra:' + est.mes + ':' + a.k, g.q, est.puntos, ahora).rowsWritten;
    if (!nuevo) continue;
    o.sql.exec('INSERT OR IGNORE INTO staff_mes (mes, area, quien, n, v, puntos, t) VALUES (?, ?, ?, ?, ?, ?, ?)', est.mes, a.k, g.q, g.n, JSON.stringify(g.v), est.puntos, ahora);
    avisar.add(g.q);
    n++;
  }
  if (n) {
    const todo = pagados(o, est.mes);
    for (const q of avisar) {
      const [ti, tx] = aviso(est.mes, todo.filter((x) => x.quien === q));
      o.aBandeja(q, 'extra-staff:' + est.mes, 'tienda', ti, tx, '#/tienda', '', ahora);
    }
  }
  return { pagados: n };
}

/** La lista de Dlx, sin Discord IDs: `{activo, puntos, dia, desde, t, meses: [{mes, ev, con_org, va, areas: [{k, ojo, pagado, gana, top: [{n, d}]}]}]}`; `gana`, el índice en `top`, o -1 */
export function panel(o) {
  const est = o.leer(ESTADO);
  if (!est || !Array.isArray(est.areas)) return null;
  const uno = (m, va) => {
    const hechos = pagados(o, m.mes), pg = new Map(hechos.map((x) => [x.area, x])), gana = reparto(m.areas, hechos);
    return { mes: m.mes, ev: m.ev, con_org: m.con_org, va: va ? 1 : 0, areas: m.areas.map((a) => {
      const p = pg.get(a.k);
      return { k: a.k, ojo: a.ojo, gana: a.top.indexOf(gana.get(a.k)), pagado: p ? { n: p.n || 'alguien que ya no está', d: detalle(a.k, p.v) } : null, top: a.top.map((x) => ({ n: x.n, d: detalle(a.k, x.v) })) };
    }) };
  };
  return { activo: !!est.activo, puntos: est.puntos, dia: est.dia, desde: est.desde, min_eventos: est.min_eventos, min_votos: est.min_votos, t: est.t || 0,
    meses: [uno(est, false)].concat(est.va ? [uno(est.va, true)] : []) };
}
/** «Olvidarme»: la fila del premio queda sin nombre ni cuenta, para que esa área no se pague otra vez */
export function olvidar(o, quien) {
  const q = String(quien);
  o.sql.exec("UPDATE staff_mes SET quien = '', n = '', v = '[]' WHERE quien = ?", q);
  const est = o.leer(ESTADO);
  if (!est || !Array.isArray(est.areas)) return;
  for (const m of [est, est.va]) if (m) for (const a of m.areas) a.top = a.top.filter((x) => x.q !== q);
  o.guardar(ESTADO, est);
}
