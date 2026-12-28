// 💼 EL SUELDO FIJO DEL STAFF, CADA LUNES (25/12/2026). Dlx: «podemos dar 500», «¿por qué sólo a los que estén en el equipo
// de DRA?», «tendríamos que monitorear la actividad de cada uno y notificarles de esto» y «Construir el conteo de cada lunes
// con los avisos, sí». La regla entera y de dónde sale cada persona: bot/staff_lunes.py. Acá, el pago y los avisos.
//
//   · EL CICLO manda en el paquete del Pase `staff_lunes: {activo, puntos, dias, lunes, gente: [{q, n, ev, ult, roles, cobra,
//     pierde}], sin: [...]}`. Los del Staff de la página activos (bot/staff_web.js) los suma `ciclo()`: sólo el objeto lo sabe.
//   · APAGADO (`activo: false`, datos/staff_lunes.json): se guarda la lista para el Dashboard y nada más.
//   · LOS PUNTOS: una fila de la billetera `sueldo:<lunes>:<id>`, que es la llave: una vez por persona y lunes aunque el ciclo
//     lo mande cien veces. No pasa por el tope de 10.000 de la semana: ése es sólo de lo que sale de los drops (`conTope()`).
//   · EL PREMIUM es una fila más de `pase_premium` CON VENCIMIENTO: hasta el final del lunes siguiente, y cada pago la corre
//     una semana. A quien ya lo tiene sin vencimiento (rol, vale, Staff de la página) no se le toca nada. `staff_lunes` guarda
//     qué vencimiento es nuestro (`esSueldo()`): así, vencido, deja de valer también para la fila premium, y un vale de
//     campeón o el evento de nuevos se usan en vez de guardarse (`sigue()` y `deTemporada()` de bot/premium_regalos.js).
//   · LOS AVISOS, a la campana y de ahí al hilo del buzón. 🔴 Nunca por DM. Dos claves fijas: `sueldo` (el de cada lunes, que
//     reemplaza al anterior; la primera vez explica qué es) y `sueldo-ojo` (una semana antes de perderlo, una vez por lunes;
//     si esa semana ayuda, se va solo).
import * as SW from './staff_web.js';

const DIA = 24 * 3600 * 1000;
import * as MA from './mando.js';
const SNOW = /^[0-9]{5,25}$/;
const FECHA = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const ROLES = ['org', 'host', 'jurado', 'dj'];
export const ESTADO = 'staff_lunes';
//: 🪪 lo de la tarjeta de staff de cada uno, de toda la temporada (`tarjetas()` de bot/staff_lunes.py)
export const TARJETAS = 'staff_tarjetas';
export const URL_TIENDA = '#/tienda';
export const URL_EVENTOS = '/freestyle-rap/eventos';
export const TABLAS_QUIEN = ['staff_lunes'];
const fila = (o, q, ...p) => o.sql.exec(q, ...p).toArray()[0] || null;
const horaDe = (t) => Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(new Date(t)));
const diaDe = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t));

export function tablas(sql) {
  // `lunes`: el último pagado · `ojo`: el último lunes que se le avisó que lo pierde · `temp`/`hasta`: el Premium que dio esto ·
  // `previo`: antes ya había tenido el de la temporada por otra vía (un rol que se fue): eso no se le quita al vencer
  sql.exec("CREATE TABLE IF NOT EXISTS staff_lunes (quien TEXT PRIMARY KEY, lunes TEXT NOT NULL DEFAULT '', ojo TEXT NOT NULL DEFAULT '', "
    + "temp TEXT NOT NULL DEFAULT '', hasta INTEGER NOT NULL DEFAULT 0, previo INTEGER NOT NULL DEFAULT 0, veces INTEGER NOT NULL DEFAULT 0)");
}

/** `AAAA-MM-DD` más `n` días. Pura. */
export const masDias = (dia, n) => new Date(Date.parse(dia + 'T12:00:00Z') + n * DIA).toISOString().slice(0, 10);
/** El instante de la medianoche (hora del este) con que empieza ese día. Pura. */
export function medianoche(dia) {
  const t = Date.parse(dia + 'T04:00:00Z');
  return horaDe(t) === 0 ? t : t + 3600 * 1000;
}
/** El lunes de la semana de un instante, en hora del este. Pura. */
export function lunesDe(t) {
  const dia = diaDe(t);
  return masDias(dia, -((new Date(dia + 'T12:00:00Z').getUTCDay() + 6) % 7));
}
/** «6 de diciembre» · con `sem`, «lunes 4 de enero». Pura. */
export const fecha = (dia, sem = false) => new Intl.DateTimeFormat('es', Object.assign({ timeZone: 'UTC', day: 'numeric', month: 'long' },
  sem ? { weekday: 'long' } : {})).format(new Date(dia + 'T12:00:00Z')).replace(',', '');
const num = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// ═══ 🔔 LOS TEXTOS ═══════════════════════════════════════════════════════════════════════════
/**
 * El aviso de cada lunes: `[título, cuerpo]`. `x`: `{puntos, dias, primera, ult, hasta, premium, miembro}`. `premium`: 'nuestro'
 * (lo tiene por esto) o 'suyo' (ya lo tenía por otra vía: de ése no se dice que vence). Pura.
 */
export function avisoPago(x) {
  const p = num(x.puntos);
  const prem = x.premium !== 'nuestro' ? '' : x.miembro ? 'Tu Pase Premium sigue activo hasta el ' + fecha(x.hasta, true) + '.'
    : 'Tu Pase Premium te espera: verifícate en DRA para usarlo.';
  if (x.primera) {
    return ['💼 Ayudar ahora tiene sueldo: +' + p + ' Puntos de Tienda',
      'Por ayudar en los eventos (organizador, host, jurado o DJ) o en la página: ' + p + ' Puntos y el Pase Premium cada lunes. Una ayuda vale por '
      + Math.round((x.dias || 28) / 7) + ' semanas, y da igual si son una o diez. ' + (x.premium === 'nuestro' && !x.miembro
        ? 'Para usar el Pase, verifícate en DRA.' : '¡Gracias!')];
  }
  return ['💼 Tu sueldo de staff: +' + p + ' Puntos de Tienda',
    ['¡Gracias por ayudar' + (x.ult ? '! Tu última ayuda fue el ' + fecha(x.ult) + '.' : ' en la página!'), prem].filter(Boolean).join(' ')];
}
/** El de una semana antes de perderlo: `[título, cuerpo]`. `x`: `{puntos, ult, proximo, premium}`. Pura. */
export function avisoOjo(x) {
  return ['⏳ Te queda una semana de sueldo de staff', 'Tu última ayuda fue el ' + fecha(x.ult) + '. Ayuda en un evento antes del '
    + fecha(x.proximo, true) + ' para seguir con los ' + num(x.puntos) + ' Puntos de Tienda' + (x.premium === 'nuestro' ? ' y el Pase Premium' : '') + ' de cada semana.'];
}

// ═══ 💎 EL PREMIUM CON VENCIMIENTO ═══════════════════════════════════════════════════════════
const tempDe = (o) => { try { const P = o.paseDatos(); return P && P.cfg && P.cfg.temp ? String(P.cfg.temp) : ''; } catch (e) { return ''; } };
/** ¿El rango `pr` de `pasePremium()` es el que dio el sueldo? `null` si no; si sí, `{previo}`. */
export function esSueldo(o, quien, temp, pr) {
  if (!pr || pr[1] == null) return null;
  let r = null;
  try { r = fila(o, 'SELECT temp, hasta, previo FROM staff_lunes WHERE quien = ?', String(quien)); } catch (e) { return null; }
  return r && r.temp === temp && Number(r.hasta) === Number(pr[1]) ? { previo: !!r.previo } : null;
}
/** Lo corre hasta `hasta`. 'nuestro' si queda por esto · 'suyo' si ya lo tiene por otra vía, igual o más largo · '' sin temporada */
function premium(o, quien, hasta, ahora, eraPrueba) {
  const temp = tempDe(o);
  if (!temp) return '';
  const pr = o.pasePremium(quien, temp), mio = esSueldo(o, quien, temp, pr);
  if (pr && !mio && (pr[1] == null || pr[1] >= hasta)) return 'suyo';
  if (mio && pr[1] >= hasta) return 'nuestro';
  // un rango cerrado que no es nuestro ni de la prueba es un Premium que ya tuvo (un rol que se fue): se anota
  const previo = mio ? mio.previo : !!(pr && !eraPrueba(quien, temp, pr));
  o.sql.exec('INSERT INTO pase_premium (quien, temp, desde, hasta) VALUES (?, ?, ?, ?) ON CONFLICT(quien, temp) DO UPDATE SET hasta = excluded.hasta',
    quien, temp, ahora, hasta);
  o.sql.exec('UPDATE staff_lunes SET temp = ?, hasta = ?, previo = ? WHERE quien = ?', temp, hasta, previo ? 1 : 0, quien);
  try { o.premiarPase(quien); } catch (e) { /* lo cobra con su próxima Tarea */ }
  return 'nuestro';
}

// ═══ 📅 LO QUE MANDA EL CICLO ════════════════════════════════════════════════════════════════
const texto = (s, n) => String(s || '').replace(/[`<>@]/g, '').slice(0, n);
/** Lo que llega, revisado; `null` si está mal. Pura. */
export function limpio(d) {
  if (!d || typeof d !== 'object' || !FECHA.test(String(d.lunes || '')) || !Number.isInteger(d.puntos) || d.puntos < 1 || d.puntos > 5000) return null;
  const vistos = new Set();
  const gente = (Array.isArray(d.gente) ? d.gente : []).slice(0, 400).filter((x) => x && SNOW.test(String(x.q)) && FECHA.test(String(x.ult))
    && !vistos.has(String(x.q)) && vistos.add(String(x.q)))
    .map((x) => ({ q: String(x.q), n: texto(x.n, 60), ev: Math.max(1, Math.min(999, Number(x.ev) || 1)), ult: String(x.ult),
      roles: ROLES.filter((r) => (x.roles || []).includes(r)), cobra: x.cobra ? 1 : 0, pierde: x.pierde ? 1 : 0 }));
  const sin = (Array.isArray(d.sin) ? d.sin : []).slice(0, 60).filter((x) => x && x.n)
    .map((x) => ({ n: texto(x.n, 60), ev: Math.max(1, Math.min(999, Number(x.ev) || 1)), ult: FECHA.test(String(x.ult)) ? String(x.ult) : '',
      sv: (Array.isArray(x.sv) ? x.sv : []).slice(0, 4).map((s) => texto(s, 10)) }));
  // 🔎 los eventos con algo sin resolver (`huecos()` de bot/staff_lunes.py): sólo para la lista de Dlx
  const huecos = (Array.isArray(d.huecos) ? d.huecos : []).slice(0, 60).filter((x) => x && x.n && x.por)
    .map((x) => ({ n: texto(x.n, 60), sv: texto(x.sv, 10), dia: FECHA.test(String(x.dia)) ? String(x.dia) : '', por: texto(x.por, 240) }));
  const tarjetas = (Array.isArray(d.tarjetas) ? d.tarjetas : []).slice(0, 400).filter((x) => Array.isArray(x) && SNOW.test(String(x[0])) && FECHA.test(String(x[3])) && FECHA.test(String(x[4])))
    .map((x) => [String(x[0]), ROLES.filter((r) => (x[1] || []).includes(r)), Math.max(1, Math.min(9999, Number(x[2]) || 1)), String(x[3]), String(x[4])]);
  return { tarjetas, activo: d.activo === true, puntos: d.puntos, dias: Math.max(7, Math.min(90, Number(d.dias) || 28)), lunes: String(d.lunes), gente, sin, huecos };
}
/** Los del Staff de la página que estaban activos al empezar ese lunes: la regla de bot/staff_web.js, en sus 14 días */
export function activosWeb(o, lunes) {
  try {
    const t = medianoche(lunes);
    return ((o.leer(SW.ESTADO) || {}).miembros || []).filter((m) => m && SNOW.test(String(m.id))
      && SW.activo(SW.resumenDe(o, m.id, t - SW.VENTANA_MS, t))).map((m) => ({ q: String(m.id), n: texto(m.n, 60) }));
  } catch (e) { return []; }
}
/**
 * El paquete del ciclo. Guarda la lista para el Dashboard y, prendido y en su semana, paga lo que falte y avisa. `eraPrueba` es
 * `esPrueba()` de bot/premium_regalos.js (la pasa el objeto: ese archivo usa éste). Devuelve `{pagados, avisados}`.
 */
export function ciclo(o, d, ahora = Date.now(), dueno = '', eraPrueba = () => false) {
  const est = limpio(d);
  if (!est) return { pagados: 0, avisados: 0 };
  // 🎛️ el interruptor del Dashboard (28/12/2026) manda sobre el de `datos/staff_lunes.json`, y nunca paga antes del 4 de enero
  const aj = o.ajustes ? o.ajustes()[MA.SUELDO] : undefined;
  if (typeof aj === 'boolean') est.activo = aj && est.lunes >= '2027-01-04';
  const web = activosWeb(o, est.lunes).filter((x) => x.q !== dueno);
  const de = new Map(est.gente.filter((x) => x.q !== dueno).map((x) => [x.q, x]));
  for (const w of web) {
    const x = de.get(w.q);
    // activo en la página cobra igual, y no lo pierde por no estar en eventos
    if (x) Object.assign(x, { cobra: 1, pierde: 0, web: 1 });
    else de.set(w.q, { q: w.q, n: w.n, ev: 0, ult: '', roles: [], cobra: 1, pierde: 0, web: 1 });
  }
  est.gente = [...de.values()];
  // aparte y sólo si cambió: la lista de Dlx se guarda en cada vuelta y ésta casi nunca se mueve
  const tj = est.tarjetas;
  delete est.tarjetas;
  if (Array.isArray(d.tarjetas) && JSON.stringify(tj) !== JSON.stringify(o.leer(TARJETAS) || null)) o.guardar(TARJETAS, tj);
  o.guardar(ESTADO, Object.assign({}, est, { t: ahora }));
  const r = { pagados: 0, avisados: 0 };
  if (!est.activo || est.lunes !== lunesDe(ahora)) return r;
  const proximo = masDias(est.lunes, 7), hasta = medianoche(masDias(est.lunes, 8));
  let miembros = new Set();
  try { miembros = o.paseDatos().miembros || miembros; } catch (e) { /* sin la lista: como si no fuera miembro */ }
  for (const x of est.gente) {
    const f = fila(o, 'SELECT lunes, ojo, veces FROM staff_lunes WHERE quien = ?', x.q);
    if (!x.pierde && f && f.ojo) {
      // ayudó a tiempo: el aviso de que lo perdía ya no es verdad
      o.sql.exec("DELETE FROM bandeja WHERE quien = ? AND clave = 'sueldo-ojo'", x.q);
      o.sql.exec("UPDATE staff_lunes SET ojo = '' WHERE quien = ?", x.q);
    }
    if (!x.cobra) continue;
    const nuevo = o.sql.exec('INSERT OR IGNORE INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, ?, ?)',
      'sueldo:' + est.lunes + ':' + x.q, x.q, est.puntos, ahora).rowsWritten;
    if (!nuevo) continue;
    o.sql.exec('INSERT INTO staff_lunes (quien, lunes, veces) VALUES (?, ?, 1) ON CONFLICT(quien) DO UPDATE SET lunes = excluded.lunes, veces = veces + 1',
      x.q, est.lunes);
    r.pagados++;
    const prem = premium(o, x.q, hasta, ahora, eraPrueba);
    const [ti, tx] = avisoPago({ puntos: est.puntos, dias: est.dias, primera: !f || !f.veces, ult: x.ult, hasta: proximo, premium: prem,
      miembro: miembros.has(x.q) });
    o.aBandeja(x.q, 'sueldo', 'tienda', ti, tx, URL_TIENDA, '', ahora);
    if (x.pierde) {
      const [t2, c2] = avisoOjo({ puntos: est.puntos, ult: x.ult, proximo, premium: prem });
      o.aBandeja(x.q, 'sueldo-ojo', 'personal', t2, c2, URL_EVENTOS, '', ahora);
      o.sql.exec('UPDATE staff_lunes SET ojo = ? WHERE quien = ?', est.lunes, x.q);
      r.avisados++;
    }
  }
  return r;
}

// ═══ 🪪 LO TUYO, PARA LA TARJETA DE STAFF Y TU SUELDO ══════════════════════════════════════════
/**
 * Lo de quien pregunta, con su sesión (`POST /avisos/racha {solo: 'staff'}`), o `null` si no es del staff:
 * `{roles, ev, desde, ult, web, sueldo}`. `roles` y `ev` son de toda la temporada; `web`, 1 si es del Staff de la página.
 * `sueldo`: `{puntos, cobra, pierde, proximo, veces}` y sólo con el pago prendido. `cobra`: este lunes le toca (o ya cobró).
 */
export function tuyo(o, quien, ahora = Date.now()) {
  const q = String(quien || '');
  if (!SNOW.test(q)) return null;
  const t = (o.leer(TARJETAS) || []).find((x) => x[0] === q), est = o.leer(ESTADO) || {};
  const x = (Array.isArray(est.gente) ? est.gente : []).find((y) => y.q === q);
  const web = ((o.leer(SW.ESTADO) || {}).miembros || []).some((m) => m && String(m.id) === q);
  if (!t && !x && !web) return null;
  const r = { roles: t ? t[1] : (x && x.roles) || [], ev: t ? t[2] : (x && x.ev) || 0, desde: t ? t[3] : '', ult: t ? t[4] : (x && x.ult) || '', web: web ? 1 : 0 };
  if (est.activo) {
    const f = fila(o, 'SELECT veces FROM staff_lunes WHERE quien = ?', q);
    r.sueldo = { puntos: est.puntos, cobra: x && x.cobra ? 1 : 0, pierde: x && x.pierde ? 1 : 0, proximo: masDias(lunesDe(ahora), 7), veces: Number(f && f.veces) || 0 };
  }
  return r;
}

// ═══ 📋 LA LISTA DE DLX (Dashboard → A mano) ═══════════════════════════════════════════════════
/** Sin Discord IDs: `{activo, puntos, dias, lunes, proximo, t, gente: [{n, ev, ult, roles, cobra, pierde, web, pagado, premium}], sin, huecos: [{n, sv, dia, por}]}` */
export function panel(o, ahora = Date.now()) {
  const est = o.leer(ESTADO);
  if (!est || !Array.isArray(est.gente)) return null;
  const temp = tempDe(o);
  const gente = est.gente.map((x) => {
    const pr = temp ? o.pasePremium(x.q, temp) : null;
    const mio = !!esSueldo(o, x.q, temp, pr);
    const y = Object.assign({}, x, { pagado: fila(o, 'SELECT 1 AS x FROM tienda WHERE id = ?', 'sueldo:' + est.lunes + ':' + x.q) ? 1 : 0,
      premium: pr && (pr[1] == null || pr[1] > ahora) ? (mio ? 'nuestro' : 'suyo') : '' });
    delete y.q;
    return y;
  });
  return { activo: !!est.activo, puntos: est.puntos, dias: est.dias, lunes: est.lunes, proximo: masDias(est.lunes, 7), t: est.t || 0, gente, sin: est.sin || [], huecos: est.huecos || [] };
}
export function olvidar(o, quien) {
  o.sql.exec('DELETE FROM staff_lunes WHERE quien = ?', String(quien));
  const est = o.leer(ESTADO);
  if (est && Array.isArray(est.gente)) o.guardar(ESTADO, Object.assign({}, est, { gente: est.gente.filter((x) => x.q !== String(quien)) }));
  const tj = o.leer(TARJETAS);
  if (Array.isArray(tj)) o.guardar(TARJETAS, tj.filter((x) => x[0] !== String(quien)));
}
