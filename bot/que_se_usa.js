// 🗂️ QUÉ OPCIONES SE USAN Y CUÁLES NO, EN CADA PARTE DE LA PÁGINA (31/12/2026).
//
// Dlx: *«necesitamos traquear cada acción que hace cada usuario en una página. Para así sabemos qué opciones son usadas, qué opciones no… y que
// el dashboard tengamos acceso a todo eso»*. Los toques ya se contaban (`clics`), pero una lista de lo tocado no dice qué NO toca nadie: para
// eso hace falta saber qué hay. Cada navegador anota, una vez por semana y por parte, los botones que tuvo adelante (`anotarOpciones()` de
// web/src/nueva/medir.js): sólo lo que dicen, nunca quién.
//
// 💸 Todas juntas en UNA fila de `estado` (`opciones`): `{clave: [navegadores que la vieron, último día, primer día]}`. Una fila por opción eran miles.
// ⚠️ Lo que se dejó de ver hace más de `OLVIDA` días ya no existe: sale de la lista.
export const OLVIDA = 45;
export const MAX = 4000;
export const MAX_CLICS = 2500;
const DIA_MS = 86400000;

/** Las opciones de un cuerpo `{o: {zona: [etiqueta, …]}}`, limpias: `[clave, …]`. `limpia` es `claveClic()` */
export function leer(d, limpia) {
  const out = [];
  const o = d && d.o && typeof d.o === 'object' && !Array.isArray(d.o) ? d.o : {};
  for (const [z, xs] of Object.entries(o).slice(0, 8)) {
    if (!Array.isArray(xs)) continue;
    for (const x of xs.slice(0, 120)) { const k = limpia(z + ':' + x); if (k && out.length < 160) out.push(k); }
  }
  return out;
}

/** Se juntan en memoria (`volcar()` las escribe con los toques) */
export function sumar(o, ks) {
  const b = (o.opcBuf = o.opcBuf || new Map());
  for (const k of ks || []) if (b.size < MAX || b.has(k)) b.set(k, (b.get(k) || 0) + 1);
}

export function volcar(o, dia) {
  const b = o.opcBuf;
  if (!b || !b.size) return;
  o.opcBuf = new Map();
  const m = o.leer('opciones') || {}, corte = new Date(Date.parse(dia + 'T12:00:00Z') - OLVIDA * DIA_MS).toISOString().slice(0, 10);
  for (const [k, n] of b) m[k] = [Math.min(1e6, ((m[k] || [0])[0] || 0) + n), dia, (m[k] || [])[2] || dia];
  let L = Object.entries(m).filter(([, x]) => x[1] >= corte);
  if (L.length > MAX) L = L.sort((x, y) => (y[1][1] > x[1][1] ? 1 : y[1][1] < x[1][1] ? -1 : y[1][0] - x[1][0])).slice(0, MAX);
  o.guardar('opciones', Object.fromEntries(L));
}

/** Los minutos por día de una zona («radio», «grabaciones»), 14 días: `[[dia, {que: minutos}], …]`. Cada día es un tramo corto del índice */
function minutos(o, zona, dia, ahora) {
  const out = [], a = zona + ':· minuto ', b = zona + ':· minuto~';
  for (let i = 13; i >= 0; i--) {
    const d = dia(ahora - i * DIA_MS), m = {};
    for (const f of o.sql.exec('SELECT k, n FROM clics WHERE dia = ? AND k >= ? AND k < ?', d, a, b).toArray()) m[f.k.slice(a.length)] = Number(f.n) || 0;
    out.push([d, m]);
  }
  return out;
}

/** Lo que dibuja «Botón por botón» y «Lo que se escucha»: 30 días. `dia` es `diaET` */
// Hasta el 31/12/2026 también se contaban nuestras pruebas: la del tutorial corrió 244 veces en diciembre, en dos tamaños, y dejó unos 920
// «Siguiente» y 460 «Terminar» en cada página. Los robots ya no cuentan (toques.js); esos dos, de esos días, no se muestran
const SIN_PRUEBAS = " AND NOT (dia <= '2026-12-31' AND (k LIKE '%:siguiente' OR k LIKE '%:terminar'))";
export function panel(o, dia, ahora = Date.now()) {
  const d30 = dia(ahora - 30 * DIA_MS), d7 = dia(ahora - 7 * DIA_MS);
  const clics = o.sql.exec('SELECT k, SUM(n) AS n, SUM(CASE WHEN dia > ? THEN n ELSE 0 END) AS s FROM clics WHERE dia > ?' + SIN_PRUEBAS + ' GROUP BY k ORDER BY n DESC LIMIT ' + MAX_CLICS, d7, d30)
    .toArray().filter((f) => !/^links:/.test(f.k)).map((f) => [f.k, Number(f.n) || 0, Number(f.s) || 0]);
  return { t: ahora, desde: d30, clics, opciones: o.leer('opciones') || {}, radio: minutos(o, 'radio', dia, ahora), grabado: minutos(o, 'grabaciones', dia, ahora) };
}
