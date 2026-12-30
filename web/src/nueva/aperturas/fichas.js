// Los dibujos de lo que sale en una apertura: un título o unos Puntos. Son SVG armados al momento, con el color de la rareza: se ven nítidos
// a cualquier tamaño y no hay nada que bajar.
const RZ = [['#AEB8C6', '#EEF2F7', '#3c4452'], ['#29B298', '#A4F5E2', '#0B5A4C'], ['#8F4FF5', '#DCC8FF', '#3B1488'], ['#F0367F', '#FFC6DC', '#7A0B3B'], ['#F5B81F', '#FFF0B0', '#8A5200'], ['#8FE3FF', '#FFFFFF', '#3B2F8C']];
const es = (s) => String(s == null ? '' : s).replace(/[<&"]/g, (c) => ({ '<': '&lt;', '&': '&amp;', '"': '&quot;' }[c]));
const url = (s) => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 400">' + s + '</svg>');

/** El título, como la chapa que va en tu tarjeta */
export function fotoTitulo(r, t) {
  const [c, cl, os] = RZ[r] || RZ[0], w = String(t).toUpperCase().split(' '), m = Math.ceil(w.length / 2);
  const L = w.length < 2 ? [w.join(' ')] : w.length === 3 ? [w.slice(0, 2).join(' '), w[2]] : [w.slice(0, m).join(' '), w.slice(m).join(' ')];
  const f = Math.min(78, 430 / Math.max(...L.map((x) => x.length)));
  return url('<path fill="' + os + '" d="M0 0h520v400H0z"/><path fill="#0b0a0d" d="M0 104h520v192H0z"/><path fill="' + c + '" d="M0 96h520v10H0zM0 294h520v10H0z"/><g fill="' + cl + '" text-anchor="middle" font-family="Archivo,Arial Narrow,sans-serif" font-weight="900" font-size="' + f + '">'
    + L.map((x, k) => '<text x="260" y="' + (200 + f * 0.36 + (k - (L.length - 1) / 2) * f * 1.08) + '">' + es(x) + '</text>').join('') + '</g>');
}

/** Una torre de `n` monedas parada en (x, y) */
function torre(x, y, n, k) {
  let s = '';
  const w = 74 * k, h = 24 * k, a = 26 * k;
  for (let i = 0; i < n; i += 1) {
    const Y = y - i * a;
    s += '<path d="M' + (x - w) + ' ' + (Y - a) + 'v' + a + 'a' + w + ' ' + h + ' 0 0 0 ' + 2 * w + ' 0v' + -a + 'z" fill="#D9941A" stroke="#0b0a0d" stroke-width="' + 7 * k + '" stroke-linejoin="round"/>'
      + '<path d="M' + (x - w * 0.62) + ' ' + (Y - a * 0.1) + 'v' + a * 0.75 + '" stroke="#FFF0B0" stroke-width="' + 9 * k + '" stroke-linecap="round"/>';
  }
  const Y = y - n * a;
  return s + '<ellipse cx="' + x + '" cy="' + Y + '" rx="' + w + '" ry="' + h + '" fill="#F5C542" stroke="#0b0a0d" stroke-width="' + 7 * k + '"/><ellipse cx="' + x + '" cy="' + Y + '" rx="' + w * 0.6 + '" ry="' + h * 0.56 + '" fill="none" stroke="#8A5200" stroke-width="' + 6 * k + '"/>';
}
/** Los Puntos: cuanto más raro, más monedas */
export function fotoPuntos(r) {
  const [c, cl, os] = RZ[r] || RZ[0];
  const rayos = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 6.283, b = a + 0.26, R = 420; return 'M260 215L' + (260 + Math.cos(a) * R).toFixed(0) + ' ' + (215 + Math.sin(a) * R).toFixed(0) + 'L' + (260 + Math.cos(b) * R).toFixed(0) + ' ' + (215 + Math.sin(b) * R).toFixed(0) + 'z'; }).join('');
  const T = [[[260, 292, 3, 1.25]], [[260, 300, 4, 1.25]], [[176, 268, 3, 1], [322, 310, 4, 1.15]], [[160, 262, 4, 1], [360, 262, 3, 1], [262, 322, 4, 1.1]], [[128, 258, 5, 0.95], [392, 258, 4, 0.95], [262, 322, 6, 1.15]], [[110, 262, 6, 0.95], [410, 262, 6, 0.95], [262, 326, 7, 1.2]]][r] || [[260, 292, 3, 1.25]];
  return url('<path fill="' + os + '" d="M0 0h520v400H0z"/><path fill="' + c + '" fill-opacity=".42" d="' + rayos + '"/><path fill="' + cl + '" fill-opacity=".9" d="M0 386h520v14H0z"/>' + T.map((t) => torre(...t)).join(''));
}
