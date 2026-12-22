// 🔢 LO QUE LA LIGA MUESTRA DE CADA UNO, PARA ULAYA (22/12/2026). Lo usan la página (web/src/ulaya_temas.js, que contesta
// «¿cuántos puntos tiene Fulano?» sin IA) y el Worker (bot/ulaya_ia.js, que se lo pasa a la IA). Sale del lobby, que ya es
// público: lo mismo que se ve en el Ranking y en el perfil. Es puro.
export const simple = (s) => ' ' + String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim() + ' ';
export const miles = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Los raperos nombrados en un texto (con su nombre entero), del nombre más largo al más corto. Hasta `n` */
export function raperosEn(texto, tabla, n = 2) {
  let T = simple(texto);
  const out = [];
  for (const [k, f] of (tabla || []).map((x) => [simple(x.n), x]).filter(([k]) => k.length > 5).sort((a, b) => b[0].length - a[0].length)) {
    if (!T.includes(k)) continue;
    out.push(f);
    T = T.replace(k, '  ');          // «Lil Nico» no es además «Nico»
    if (out.length >= n) break;
  }
  return out;
}

/** El servidor nombrado, y el texto con «servidor» en su lugar. `{s, q}` */
export function servidorEn(texto, svs) {
  const T = simple(texto), L = [];
  (svs || []).forEach((s) => [s.nombre, s.sigla, s.sv].forEach((n) => { const k = simple(n); if (k.length > 3) L.push([k, s]); }));
  const h = L.sort((a, b) => b[0].length - a[0].length).find(([k]) => T.includes(k));
  return h ? { s: h[1], q: T.replace(h[0], ' servidor ').trim() } : { s: null, q: String(texto || '') };
}

let NOMBRES = null;
export const paisEs = (cc) => {
  if (!/^[a-z]{2}$/i.test(String(cc || ''))) return '';
  try { NOMBRES = NOMBRES || new Intl.DisplayNames(['es'], { type: 'region' }); return NOMBRES.of(String(cc).toUpperCase()) || ''; } catch (e) { return String(cc).toUpperCase(); }
};

// [cómo se pregunta, el nombre del dato, el dato]. Sin dato, no va: nunca un cero inventado
const DATOS = [
  ['pos', /\b(puesto|puestos|lugar|posicion|position|place)\b/, 'Puesto en la Temporada', (f) => (f.pos ? '#' + f.pos : '')],
  ['pts', /\b(punto|puntos|pts|points?)\b/, 'Puntos de Temporada', (f) => (f.pts != null ? miles(f.pts) : '')],
  ['rg', /\b(rango|rank|letra)\b/, 'Rango', (f) => f.rg || 'todavía sin rango'],
  ['sc', /\bscore\b/, 'Score del Competitivo', (f) => (f.sc ? String(f.sc).replace('.', ',') : '')],
  ['ovr', /\b(ovr|media|general)\b/, 'OVR', (f) => (f.ovr ? String(f.ovr) : '')],
  ['ev', /\b(evento|eventos|events?)\b/, 'Eventos en la temporada', (f) => (f.ev != null ? String(f.ev) : '')],
  ['oro', /\b(gano|ganados?|oros?|titulos?|campeon|won|wins)\b/, 'Eventos ganados', (f) => (f.oro != null ? String(f.oro) : '')],
  ['pod', /\b(podio|podios|podiums?)\b/, 'Podios', (f) => (f.pod != null ? String(f.pod) : '')],
  ['du', /\b(duelo|duelos|duels?)\b/, 'Duelos ganados', (f) => (f.du ? f.du[0] + ' de ' + f.du[1] : '')],
  ['wr', /\b(win|winrate|victorias|porcentaje)\b/, 'Win%', (f) => (f.wr ? String(f.wr).replace('.', ',') : '')],
  ['rch', /\b(racha|streak)\b/, 'Racha', (f) => ((f.rch || []).length > 1 ? f.rch[0] + ' ahora, ' + f.rch[1] + ' la mejor' : '')],
  ['crew', /\b(crew|crews|equipo)\b/, 'Crew', (f) => f.crew || 'sin crew'],
  ['cc', /\b(pais|country|nacionalidad)\b/, 'País', (f) => paisEs(f.cc)],
  ['sv', /\b(servidor|server|representa)\b/, 'Servidor donde más suma', (f, h) => (f.sv ? (h.sigla ? h.sigla(f.sv) : f.sv) : '')],
];
/** Los datos de un rapero: `[[id, nombre, valor]]`. `h`: `{sigla(sv)}` */
export const hechos = (f, h = {}, ids = null) => DATOS.filter(([id]) => !ids || ids.includes(id)).map(([id, , t, v]) => [id, t, v(f, h)]).filter((x) => x[2] !== '');

const DE_MAS = new Set(('cuantos cuantas cuanto cuanta cual que quien como donde es el la los las de del al a y en su sus tiene tienen lleva llevan va van esta estan hizo con por temporada ranking actual actualmente ahora hoy rapero mc '
  + 'hay me dices dime saber quiero hola how many much what which is does do have has the of in s his her their he she they numero numeros stats estadisticas datos perfil info profile total totales este esta ha sacado competido compite participado ganado').split(' '));
/**
 * Qué datos de ese rapero pide la pregunta: los ids de `DATOS`, los cuatro de siempre si sólo lo nombra, o `null` si dice
 * algo más («¿cuántos puntos le faltan a…?», «…ayer»): eso no es un número que esté escrito
 */
export function quePide(texto, f) {
  let T = simple(texto).replace(simple(f.n), '  ');
  const ids = DATOS.filter(([, re]) => re.test(T)).map((x) => x[0]);
  DATOS.forEach(([, re]) => { T = T.replace(new RegExp(re.source, 'g'), ' '); });
  if (T.split(/\s+/).some((p) => p && !DE_MAS.has(p))) return null;
  // «¿cuántos eventos ganó?» son los ganados, no los que compitió
  if (ids.includes('oro') && ids.includes('ev')) ids.splice(ids.indexOf('ev'), 1);
  return ids.length ? ids.slice(0, 4) : ['pos', 'pts', 'rg', 'ev'];
}
