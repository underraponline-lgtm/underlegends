// ✂️ LO QUE SE PONE SOBRE UNA TARJETA DE CREW, CON LA FORMA DE LA TARJETA (27/12/2026, Dlx: «asegurarnos de que los efectos
// funcionen en las diferentes variantes»). Los efectos de carta de la Tienda se dibujaron sobre la Temporada, que es un rectángulo:
// la corriente recorre una caja de 100 × 146, las llamas y las chispas nacen en sus cuatro lados. La de crew puede ser un escudo,
// un arco o un papel rasgado (`SILUETAS` de bot/crew_carta.js), y ahí la caja quedaba en el aire. Acá, y en ningún otro lado, lo que
// estaba pegado al borde de la caja pasa al borde de la forma. `pol`: `[[x, y], …]` en 300 × 438.
export const FW = 300, FH = 438;

/** Los cruces de la forma con la recta `eje = v` (`0`: x, `1`: y), sobre el otro eje: `[menor, mayor]`. */
function cruces(pol, eje, v) {
  const o = 1 - eje, xs = [];
  pol.forEach((a, i) => {
    const b = pol[(i + 1) % pol.length], d = b[eje] - a[eje];
    if (d === 0) { if (Math.abs(a[eje] - v) < 0.01) xs.push(a[o], b[o]); return; }
    const t = (v - a[eje]) / d;
    if (t >= 0 && t <= 1) xs.push(a[o] + (b[o] - a[o]) * t);
  });
  return xs.length ? [Math.min(...xs), Math.max(...xs)] : null;
}
/** Cuánto baja la forma en el medio de arriba: la corona del marco se apoya ahí. */
export const arribaDe = (pol) => (pol ? (cruces(pol, 0, FW / 2) || [0])[0] : 0);
export const camino = (pol, k = 1) => pol.map(([x, y], i) => (i ? 'L' : 'M') + +(x * k).toFixed(2) + ' ' + +(y * k).toFixed(2)).join('') + 'Z';
/** De `[x, y, x, y…]` (como viaja) a la forma. */
export const deLista = (l) => (Array.isArray(l) && l.length >= 6 ? l.reduce((o, v, i) => (i % 2 ? o[o.length - 1].push(v) : o.push([v]), o), []) : null);

/** Dónde va la fila de puntos (`filaPuntos()` de bot/crew_carta.js), para el CSS del efecto. */
export const filaCss = (f) => (f ? { '--cf-x': (f[0] / FW * 100).toFixed(1) + '%', '--cf-y': (f[1] / FH * 100 - 1.5).toFixed(1) + '%', '--cf-w': (f[2] / FW * 100).toFixed(1) + '%' } : {});

/** Un punto del borde de la caja de 100 × 146, corrido al borde de la forma. Lo que no está cerca de un lado no se mueve. */
export function alBorde(pol, x, y) {
  const k = FW / 100, en = (v, m) => Math.max(1, Math.min(m - 1, v));
  if (x < 15 || x > 85) {
    const c = cruces(pol, 1, en(y * k, FH));
    return c ? [x + (x < 15 ? c[0] : c[1] - FW) / k, y] : [x, y];
  }
  if (y > 15 && y < 131) return [x, y];
  const c = cruces(pol, 0, en(x * k, FW));
  return c ? [x, y + (y <= 15 ? c[0] : c[1] - FH) / k] : [x, y];
}
/** El molde de un efecto con lo del borde en su lugar. Sin forma, o si la forma es la caja, tal cual. */
export function aLaForma(html, pol) {
  if (!pol || !html.includes('viewBox="-10 -10 120 166"')) return html;
  return html.replace(/<rect class="ta-corriente"[^>]*?rx="5"/g, () => '<path class="ta-corriente" d="' + camino(pol, 100 / FW) + '"')
    .replace(/transform="translate\((-?[\d.]+),(-?[\d.]+)\)/g, (_, x, y) => 'transform="translate(' + alBorde(pol, +x, +y).map((v) => +v.toFixed(1)).join(',') + ')');
}

/** La forma como imagen, para recortar un efecto (`--carta`). `huecos`: el dibujo de lo que asoma, que el efecto no pinta. */
export const imagenDe = (pol, huecos = '') => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 438" width="600" height="876">'
  + (huecos ? '<mask id="m"><rect width="300" height="438" fill="#fff"/>' + huecos + '</mask>' : '') + '<path d="' + camino(pol) + '" fill="#0B0B10"' + (huecos ? ' mask="url(#m)"' : '') + '/></svg>').replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29');
