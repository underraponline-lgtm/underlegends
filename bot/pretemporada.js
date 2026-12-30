// 🌙 LA PRETEMPORADA (Dlx, 25/12/2026: enero es pretemporada y no hay Most Wanted): ¿ya cerró la temporada y no arrancó la que
// sigue? La misma cuenta para el Worker (mw_dc.js, faq_dc.js, ulaya_ia.js) y para la página (web/src/liga.js la importa).
//
// 🔑 SALE DE `lobby.fase` (`{arranca, termina, vuelve?}`, bot/subir_web.py, que lo saca de comun/temporada.py): ninguna fecha se
// escribe acá. Se prende sola al pasar el último día en hora del este, aunque el ciclo no haya corrido (de 3 a 11 AM no corre), y
// se apaga sola cuando `fase` pasa a ser la de la temporada que sigue.

/** El día (`AAAA-MM-DD`) de `ahora` en hora del este. */
// ⚠️ el formateador se arma UNA vez: armarlo en cada pregunta costaba 268 ms al abrir la página en un celular (30/12/2026)
let FMT = null, ult = [0, ''];
const diaET = (ahora) => {
  // y dentro del mismo minuto es el mismo día: la página lo pregunta por cada persona de cada tabla
  const min = Math.floor(Number(new Date(ahora)) / 6e4);
  if (ult[0] === min && ult[1]) return ult[1];
  const p = {};
  FMT = FMT || new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
  FMT.formatToParts(new Date(ahora)).forEach((x) => { p[x.type] = x.value; });
  ult = [min, p.year + '-' + p.month + '-' + p.day];
  return ult[1];
};
const esDia = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));

/** ¿Es pretemporada? Sin fechas, no. Pura. */
export function enPretemporada(fase, ahora = Date.now()) {
  const f = fase || {};
  if (!esDia(f.arranca) || !esDia(f.termina)) return false;
  const hoy = diaET(ahora);
  // antes de arrancar sólo es pretemporada si el ciclo lo dice (`vuelve`): la semana de prueba de la T1 no lo era
  return hoy > f.termina || (hoy < f.arranca && !!f.vuelve);
}

/** Cuándo vuelve: «la Temporada 2, en febrero», o con su día si ya lo tiene (`comun/temporada.vuelve()`). */
export const vuelve = (fase) => String((fase || {}).vuelve || 'la Temporada 2, en febrero');
/** Lo corto, para una etiqueta. ⚠️ Tiene que ser verdad: la racha y las cabezas con precio pagan sin mirar la temporada. */
export const PRE = 'Pretemporada: ganas Puntos de Tienda';
/** La línea entera, la misma que `comun/temporada.pre_txt()`. */
export const preTxt = (fase) => PRE + ' con tu racha y con cada cabeza con precio que cazas. Los puntos de Temporada vuelven con ' + vuelve(fase) + '.';
/** Lo del Most Wanted, en el descanso. */
export const mwTxt = (fase) => 'El Most Wanted descansa. Vuelve con ' + vuelve(fase) + '.';

/** El último día de la temporada como se lee: «jueves 31/12 a medianoche» (`comun/temporada.cierre_txt()`). */
export function cierreTxt(fase) {
  const t = (fase || {}).termina;
  if (!esDia(t)) return '';
  const d = new Date(t + 'T12:00:00Z');
  return ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][d.getUTCDay()] + ' ' + d.getUTCDate() + '/' + (d.getUTCMonth() + 1) + ' a medianoche';
}

/** El instante del cierre: las 00:00 del este del día que sigue al último (`comun/temporada.fin()`), en ms, o `null`. Pura. */
export function cierreMs(fase) {
  const t = (fase || {}).termina;
  if (!esDia(t)) return null;
  // el este está a 5 horas de UTC en invierno y a 4 en verano: la primera de las dos que ya es otro día
  for (const h of [28, 29]) {
    const ms = Date.parse(t + 'T00:00:00Z') + h * 3600000;
    if (diaET(ms) !== t && diaET(ms - 1000) === t) return ms;
  }
  return null;
}

/** 🌙 EL LOBBY EN PRETEMPORADA, para la página: sin multiplicadores, evento dorado, guerra ni metas (no suman), y sin una lista
 * de Most Wanted que ya cerró (la del lobby de antes, hasta que pase el ciclo). Lo de la temporada que cerró queda. Pura. */
export function deDescanso(D) {
  const mw = D.mw ? Object.assign({}, D.mw, { b: [], ant: D.mw.descanso ? D.mw.ant || [] : [] }) : D.mw;
  const mult = D.mult ? Object.assign({}, D.mult, { sv: {}, dorado: null, guerra: null, metas: {}, meta_va: {} }) : D.mult;
  return Object.assign({}, D, { mw, mult });
}

/** ¿`fin` es el cierre de la temporada? (la última lista del Most Wanted termina ahí y no un lunes). Pura. */
export function esCierre(fase, fin) {
  const t = Date.parse(fin || ''), f = fase || {};
  return !!t && esDia(f.termina) && diaET(t - 1000) === f.termina && diaET(t) !== f.termina;
}
