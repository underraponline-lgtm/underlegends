// Las láminas de la gira en 3D: qué imagen lleva cada premio de pie en su pedestal. Tu tarjeta es la tuya; lo que no
// tiene dibujo propio (un título, un color, un fondo, una reacción, un marco) se pinta aquí, en un lienzo.
// Lo que devuelve lo carga `lamina()` de pase_mundo.js: una dirección, un lienzo o una promesa de lienzo.
const AN = 420, AL = 560;
const METAL = { Premium: '#E41373', Plata: '#C9D2DE', Oro: '#F5C542' };
const LETRA = (px) => '900 ultra-condensed ' + px + 'px Archivo, "Arial Narrow", sans-serif';
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
function caja(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
const trae = (u) => new Promise((si, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => si(i); i.onerror = () => no(new Error('sin imagen')); i.src = u; });

/** Un texto partido en renglones que entran en `w` */
function renglones(x, t, w) {
  const L = [''];
  String(t).split(' ').forEach((p) => { const y = (L[L.length - 1] + ' ' + p).trim(); if (x.measureText(y).width > w && L[L.length - 1]) L.push(p); else L[L.length - 1] = y; });
  return L;
}
function placa(t, fondo, tinta, w = 520, h = 210) {
  const [c, x] = lienzo(w, h);
  caja(x, 6, 6, w - 12, h - 12, 26); x.fillStyle = fondo; x.fill(); x.lineWidth = 8; x.strokeStyle = 'rgba(255,255,255,.85)'; x.stroke();
  let px = 92;
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = tinta;
  let L;
  do { x.font = LETRA(px); L = renglones(x, t.toUpperCase(), w - 60); px -= 6; } while ((L.length * px > h - 40 || L.length > 2) && px > 34);
  L.forEach((r, i) => x.fillText(r, w / 2, h / 2 + (i - (L.length - 1) / 2) * (px + 8) + 4));
  return c;
}
function cuadro(pinta) {
  const [c, x] = lienzo(AN, AL);
  caja(x, 8, 8, AN - 16, AL - 16, 30); x.save(); x.clip(); x.fillStyle = '#15151b'; x.fillRect(0, 0, AN, AL); pinta(x); x.restore();
  caja(x, 8, 8, AN - 16, AL - 16, 30); x.lineWidth = 10; x.strokeStyle = 'rgba(255,255,255,.85)'; x.stroke();
  return c;
}
const pie = (x, t) => { x.font = LETRA(62); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; renglones(x, t.toUpperCase(), AN - 50).forEach((r, i, L) => x.fillText(r, AN / 2, AL - 84 + (i - (L.length - 1)) * 58)); };

// La tarjeta entera mide 990 de ancho y en la gira se ve a menos de 500: con su marco ocupaba 8 MB de gráfica, y una cuenta lleva hasta
// cinco. Entra a la medida de la de ejemplo, que es la que ve quien todavía no tiene la suya
const TOPE = 560;
const alTope = (i, mas, pinta) => {
  const w = i.width + mas, h = i.height + mas, f = Math.min(1, TOPE / i.width), [z, x] = lienzo(Math.round(w * f), Math.round(h * f));
  x.imageSmoothingQuality = 'high'; x.scale(z.width / w, z.height / h); pinta(x, w, h);
  return z;
};

/**
 * La lámina del premio `[tipo, valor]`, o `null` si ese premio tiene su propio molde en 3D (Puntos, insignias, drops, cofres).
 * `D`: `{ tarjeta, ejemplo, fondo, nombre }`: tu tarjeta y las imágenes de la página.
 */
export function laminaDe([t, v], D) {
  if (t === 'tarjeta') return D.tarjeta ? trae(D.tarjeta).then((i) => (i.width > TOPE ? alTope(i, 0, (x) => x.drawImage(i, 0, 0)) : i)) : D.ejemplo;
  if (t === 'titulo') return placa(v || 'Título', '#ffd84d', '#111');
  if (t === 'color') return placa(D.nombre || 'Tu nombre', '#111116', v === 'elegir' ? '#8FD8FF' : '#F5C542');
  if (t === 'emblema') return placa('Premium', '#e41373', '#fff', 420, 200);
  if (t === 'reaccion') return cuadro((x) => { x.font = '210px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(v || '👏', AN / 2, AL / 2 - 50); pie(x, 'Reacción'); });
  if (t === 'brillo') {
    return cuadro((x) => { const g = x.createRadialGradient(AN / 2, 220, 10, AN / 2, 220, 260); g.addColorStop(0, '#fff6cf'); g.addColorStop(0.35, '#F5C542'); g.addColorStop(1, '#15151b'); x.fillStyle = g; x.fillRect(0, 0, AN, AL); pie(x, 'Brillo'); });
  }
  if (t === 'fondo') return trae(D.fondo).then((i) => cuadro((x) => { const k = Math.max(AN / i.width, AL / i.height); x.drawImage(i, (AN - i.width * k) / 2, 0, i.width * k, i.height * k); x.fillStyle = 'rgba(3,3,4,.45)'; x.fillRect(0, AL - 170, AN, 170); pie(x, v === 'perfil' ? 'Tu perfil' : 'Tu página'); }));
  if (t === 'marco' || t === 'carta') {
    const c = t === 'carta' ? '#F5C542' : METAL[v] || '#E41373';
    return trae(D.tarjeta || D.ejemplo).then((i) => alTope(i, 52, (x, w, h) => {
      caja(x, 0, 0, w, h, 44); x.fillStyle = c; x.fill();
      caja(x, 9, 9, w - 18, h - 18, 38); x.fillStyle = '#0b0b0d'; x.fill();
      x.drawImage(i, 26, 26);
    }));
  }
  return null;
}
/** ¿Este premio va en lámina? (los demás tienen molde) */
export const conLamina = (t) => ['tarjeta', 'titulo', 'color', 'emblema', 'reaccion', 'brillo', 'fondo', 'marco', 'carta'].includes(t);
