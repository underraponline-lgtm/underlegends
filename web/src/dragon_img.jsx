// 🐉 EL DRAGÓN Y EL CARTEL, PARA LAS IMÁGENES QUE DIBUJA LA PÁGINA (27/12/2026; hoy, las de `/perfil` y `/vitrina`, og_img.jsx).
//
// Es el mismo trazo de bot/dragon_dibujo.py —el de «Quiénes somos», los fijados de Instagram y los mensajes de DRA— pasado a
// JS, con sus mismos trazos y sus mismas cuentas: si aquél cambia, se cambia acá. La trama de puntos es la de las portadas de
// DRA: la foto en grises, con puntos de tinta más grandes donde es más oscura.
//
// ⚠️ Pura y sin red: lo que se dibuja sale de lo que se le pasa.
import { useEffect, useRef } from 'react';

export const TINTA = '#0B0A0D', VERDE = '#29B298', SOMBRA = '#12806C', MAGENTA = '#E41373', PAPEL = '#F2EEE6', AMARILLO = '#FFD84D';

const CAB = 'M477,197 Q560,165 630,198 Q668,220 697,249 Q703,225 703,188 Q750,240 757,300 Q758,322 764,331 Q815,376 880,404 '
  + 'Q862,455 845,507 Q780,492 719,474 Q690,462 664,470 Q625,462 604,428 Q585,380 582,330 Q582,285 596,254 Q565,200 '
  + '477,197Z';
const MAG = 'M598,237 L580,218 L566,208 L556,203 L535,196 L518,193 L504,193 L503,192 L520,186 L536,184 L562,184 L584,188 L598,192 '
  + 'L627,203 L626,205 L614,209 L604,217 L600,226 L598,237Z M748,293 L746,292 L737,272 L729,259 L720,252 L710,245 '
  + 'L708,204 L710,204 L719,217 L737,252 L745,276 L748,287 L748,293Z M858,439 L856,438 L854,429 L850,420 L839,406 '
  + 'L790,368 L777,357 L776,354 L800,372 L827,387 L869,406 L869,409 L858,439Z';
const OJO_B = 'M698,376 L688,376 L666,371 L654,365 L641,354 L631,338 L626,326 L624,314 L624,302 L626,294 L632,294 L652,302 L682,320 '
  + 'L706,339 L718,352 L728,364 L727,368 L722,370 L698,376Z';
const OJO = 'M698,369 L688,369 L670,366 L655,359 L646,352 L637,338 L633,327 L631,314 L632,301 L656,311 L682,326 L706,345 L720,363 '
  + 'L719,364 L714,366 L698,369Z';
const MARCAS = [[640, 250], [662, 268], [640, 284], [616, 268], [684, 290], [706, 308], [728, 330], [616, 300], [700, 276], [722, 298], [740, 352], [764, 372], [612, 332], [612, 364], [632, 388], [656, 404]];

// el punto `t` de la curva que pasa por todos los puntos (Catmull-Rom)
function curva(p, t) {
  const i = Math.min(Math.floor(t), p.length - 2), u = t - i;
  const [a, b, c, d] = [-1, 0, 1, 2].map((k) => p[Math.max(0, Math.min(p.length - 1, i + k))]);
  return [0, 1, 2].map((k) => 0.5 * ((2 * b[k]) + (-a[k] + c[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u
    + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * u ** 3));
}
const f1 = (x) => x.toFixed(1);
const lin = (q) => q.map(([x, y]) => f1(x) + ',' + f1(y)).join(' ');

/** El cuerpo, de la cola a la nuca (`[[x, y, grosor], …]`). `lado`: de qué costado del avance va el lomo (1, la izquierda) */
function cuerpo(puntos, lado, w = 11, paso = 40) {
  const P = [], L = [0];
  for (let i = 0; i <= (puntos.length - 1) * paso; i++) P.push(curva(puntos, i / paso));
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const largo = L[L.length - 1];
  const en = (s0) => {
    const s = Math.max(0, Math.min(largo - 0.01, s0));
    let a = 0, b = L.length - 1;
    while (a < b - 1) { const m = (a + b) >> 1; if (L[m] <= s) a = m; else b = m; }
    const u = (s - L[a]) / ((L[a + 1] - L[a]) || 1), p = [0, 1, 2].map((k) => P[a][k] * (1 - u) + P[a + 1][k] * u);
    const j = Math.max(0, a - 5), k = Math.min(P.length - 1, a + 6), dx = P[k][0] - P[j][0], dy = P[k][1] - P[j][1], n = Math.hypot(dx, dy) || 1;
    return [p[0], p[1], Math.max(1, p[2]), dx / n, dy / n];
  };
  const pt = (s, v0) => { const [x, y, r, dx, dy] = en(s), v = v0 * lado; return [x + dy * v * r, y - dx * v * r]; };
  const N = Array.from({ length: 501 }, (_, i) => (largo * i) / 500), R = N.slice().reverse();
  let o = '';
  for (let s = 22; s < largo - 14;) {
    const r = en(s)[2], a = r * 0.5, b = r * 0.95;
    o += `<polygon points="${lin([pt(s - a, 0.92), pt(s - a * 1.5, 1 + b / r), pt(s + a, 0.92)])}" fill="${MAGENTA}" stroke="${TINTA}" stroke-width="${f1(w * 0.4)}" stroke-linejoin="round"/>`;
    s += Math.max(3, a * 2.1);
  }
  o += `<polygon points="${lin(N.map((q) => pt(q, 1)).concat(R.map((q) => pt(q, -1))))}" fill="${VERDE}" stroke="${TINTA}" stroke-width="${w}" stroke-linejoin="round"/>`;
  for (const [v0, v1, c] of [[-0.05, -0.42, SOMBRA], [-0.42, -1, PAPEL]]) {
    o += `<polygon points="${lin(N.map((q) => pt(q, v0)).concat(R.map((q) => pt(q, v1))))}" fill="${c}"/>`;
  }
  for (let s = 10, f = 0; s < largo; f++) {
    const r = en(s)[2], p = r * 0.52;
    for (const v of f % 2 ? [0.72, 0.24] : [0.95, 0.48, 0.02]) {
      const q = Array.from({ length: 11 }, (_, t) => pt(s - p * 0.95 * Math.sin((t * Math.PI) / 10), v + 0.25 * Math.cos((t * Math.PI) / 10)));
      o += `<polyline points="${lin(q)}" fill="none" stroke="${TINTA}" stroke-width="${f1(Math.max(1.2, r * 0.055))}" stroke-linecap="round" opacity=".85"/>`;
    }
    s += Math.max(3, p * 0.62);
  }
  for (let s = 10; s < largo;) {
    const r = en(s)[2];
    o += `<polyline points="${lin([pt(s, -0.44), pt(s + r * 0.12, -0.72), pt(s, -0.98)])}" fill="none" stroke="${TINTA}" stroke-width="${f1(Math.max(1.2, r * 0.07))}"/>`;
    s += Math.max(3, r * 0.55);
  }
  return o;
}

/** La cabeza, con la nuca en (x, y). `mira`: -1 a la izquierda, 1 a la derecha */
function cabeza(x, y, e, mira, giro) {
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${giro}) scale(${(mira * e).toFixed(3)} ${e.toFixed(3)}) rotate(-6) translate(-596 -342)">`
    + `<path d="${CAB}" fill="${TINTA}" stroke="${TINTA}" stroke-width="16" stroke-linejoin="round"/><path d="${CAB}" fill="${VERDE}"/>`
    + `<path d="M600,428 Q625,462 664,470 L690,462 L719,474 L845,507 L852,486 Q760,470 716,440 Q660,440 600,396Z" fill="${SOMBRA}"/>`
    + `<path d="M848,478 Q770,462 722,424" fill="none" stroke="${TINTA}" stroke-width="6" stroke-linecap="round"/>`
    + `<path d="${MAG}" fill="${MAGENTA}" stroke="${TINTA}" stroke-width="2"/><path d="${OJO_B}" fill="#fff" stroke="${TINTA}" stroke-width="5"/>`
    + `<path d="${OJO}" fill="${MAGENTA}"/><g fill="none" stroke="${TINTA}" stroke-width="3" opacity=".8">`
    + MARCAS.map(([a, b]) => `<path d="M${a},${b} q-11,9 0,18"/>`).join('') + '</g></g>';
}

/** 🐉 El dragón entero, en una capa de `ancho`×`alto`: `puntos` de la cola a la nuca, `mira` a dónde mira */
export function Dragon({ puntos, mira = -1, giro = 0, e, ancho = 1200, alto = 960, z }) {
  const [x, y, r] = puntos[puntos.length - 1], E = e || r * 0.0155, k = E / 0.868;
  // el cuello sigue adentro de la cabeza, para que no se vea la unión
  const p = puntos.concat([[x + mira * k * 38, y + k * 16, r], [x + mira * k * 84, y + k * 44, r * 0.96]]);
  const svg = cuerpo(p, mira > 0 ? 1 : -1) + cabeza(x, y, E, mira, giro);
  return <svg className="oi-capa" style={{ zIndex: z }} width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** 🏆 La copa de los premios. `plata`, la de una final; `sola`, sólo el contorno (el lugar vacío) */
export function CopaD({ plata, sola, className }) {
  const q = 'M-62,-96 H62 V-40 Q62,34 14,46 V72 H44 V102 H-44 V72 H-14 V46 Q-62,34 -62,-40Z';
  const a = 'M-62,-76 H-104 Q-108,0 -48,8 M62,-76 H104 Q108,0 48,8';
  const st = { stroke: TINTA, strokeWidth: 11, strokeLinejoin: 'round', strokeLinecap: 'round' };
  const c = plata ? '#C9CDD4' : '#E7B622';
  if (sola) {
    return <svg className={className} viewBox="-120 -110 240 226" aria-hidden="true"><path d={a} fill="none" {...st} /><path d={q} fill="none" {...st} strokeDasharray="20 18" /></svg>;
  }
  return (
    <svg className={className} viewBox="-120 -110 240 226" aria-hidden="true">
      <path d={a} fill="none" stroke={TINTA} strokeWidth="32" /><path d={a} fill="none" stroke={c} strokeWidth="12" />
      <path d={q} fill={c} {...st} /><path d="M-36,-78 V-40 Q-36,0 -20,16" fill="none" stroke="#fff" strokeWidth="11" strokeLinecap="round" />
      <path d="M0,-66 L10,-42 L36,-40 L16,-23 L22,3 L0,-11 L-22,3 L-16,-23 L-36,-40 L-10,-42Z" fill={plata ? PAPEL : MAGENTA} stroke={TINTA}
        strokeWidth="6" strokeLinejoin="round" transform="translate(6 6)" />
    </svg>
  );
}

// ── el cartel: un color, y la escena en puntos de tinta ──
/** Un color de la Liga (el del rango, el de un servidor) llevado a color de cartel: el mismo tono, con cuerpo y sin llegar a
 *  pastel ni a negro, para que el blanco con contorno se lea encima. Un gris sigue siendo gris */
export function colorCartel(hex) {
  const n = parseInt(String(hex || '').replace('#', ''), 16);
  if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return '#D8364A';
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((x) => x / 255);
  const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const h = !d ? 0 : M === r ? 60 * (((g - b) / d + 6) % 6) : M === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return `hsl(${h.toFixed(0)} ${Math.round(100 * (s < 0.35 ? s : Math.max(0.62, Math.min(0.78, s))))}% ${Math.round(100 * Math.max(0.42, Math.min(0.53, l)))}%)`;
}

/** Los puntos: la imagen en grises, entre sus propios claros y oscuros, con una pantalla a 45° de `celda` px */
function puntear(cv, im, celda, foco, gama) {
  const W = cv.width, H = cv.height, g = cv.getContext('2d', { willReadFrequently: true });
  const z = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * z, h = im.naturalHeight * z;
  g.drawImage(im, (W - w) * 0.5, (H - h) * foco, w, h);
  const D = g.getImageData(0, 0, W, H), p = D.data, n = W * H, gris = new Float32Array(n), cu = new Uint32Array(256);
  for (let i = 0; i < n; i++) { const v = 0.299 * p[i * 4] + 0.587 * p[i * 4 + 1] + 0.114 * p[i * 4 + 2]; gris[i] = v; cu[v | 0]++; }
  const perc = (q) => { let a = 0; for (let i = 0; i < 256; i++) { a += cu[i]; if (a >= n * q) return i; } return 255; };
  const lo = perc(0.1), hi = Math.max(lo + 1, perc(0.9)), k = Math.PI / celda / Math.SQRT2;
  const T = [0x0B, 0x0A, 0x0D];
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const v = Math.pow(Math.max(0, Math.min(1, (gris[i] - lo) / (hi - lo))), gama);
      const s = (Math.cos((x + y) * k) * Math.cos((x - y) * k) + 1) / 2;
      const o = i * 4;
      p[o] = T[0]; p[o + 1] = T[1]; p[o + 2] = T[2]; p[o + 3] = Math.max(0, Math.min(1, (s - v) * 5 + 0.5)) * 255;
    }
  }
  g.putImageData(D, 0, 0);
}
/** La trama de una imagen en un lienzo. `alTerminar()` cuando está dibujada, también si no se pudo (queda el color solo) */
export function Trama({ src, ancho = 1200, alto, celda = 11, foco = 0.5, gama = 0.4, alTerminar }) {
  const ref = useRef(null);
  useEffect(() => {
    let vivo = true;
    const fin = () => { if (vivo && alTerminar) alTerminar(); };
    if (!src) { fin(); return undefined; }
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => { try { if (vivo && ref.current) puntear(ref.current, im, celda, foco, gama); } catch (e) { /* el color solo */ } fin(); };
    im.onerror = fin;
    im.src = src;
    return () => { vivo = false; };
  }, [src, alto]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas className="oi-capa" ref={ref} width={ancho} height={alto} />;
}
