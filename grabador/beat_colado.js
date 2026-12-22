// 🎧 ¿SE CUELA EL BEAT POR EL MICRÓFONO? (22/12/2026). Lo usa la prueba de micro (microfono.js).
//
// Dlx, 22/12/2026: *«que detecte si el beat se cuela por el micrófono»*. Le pasa a quien compite con parlantes, o con los
// audífonos muy fuertes: el beat que oye vuelve a entrar por su micrófono, atrasado, y los demás lo escuchan doble.
//
// CÓMO SE SABE: en la prueba, el beat lo pone ULAYA, así que se sabe exactamente qué sonó y cuándo. Se busca ESE sonido
// adentro de lo que llega del micrófono, en ventanas de `VENTANA_S`, probando todos los atrasos hasta `ATRASO_MAX_S`. Si el
// beat está, casi todas las ventanas dan el MISMO atraso; si no está, cada una da uno cualquiera. No se mira el ritmo:
// rapear clavado en el beat no es tener el beat colado, y con el volumen o la batería se confundirían.
//
// ⚠️ Sólo reconoce el beat que puso ULAYA. Música de la persona (o la tele) no la detecta: no hay con qué comparar.
// ⚠️ Un filtrado que casi no se oye no se avisa: tiene que estar a menos de `AUDIBLE_DB` por debajo de la voz.
// Los números salen de voces simuladas (beat_colado_prueba.js), no de micrófonos de verdad: se ajustan con los primeros.

import { spawn } from 'node:child_process';

export const HZ_BEAT = 8000;
export const VENTANA_S = 2;
export const SALTO_S = 1;
export const ATRASO_MAX_S = 1.6;
//: cuánto pueden diferir los atrasos de dos ventanas del mismo filtrado (el reloj de la tarjeta de sonido y la red)
export const MISMO_ATRASO_MS = 20;
//: cuántas ventanas, y qué parte de las que se pudieron mirar, tienen que coincidir
export const VENTANAS_MIN = 4;
export const PARTE_MIN = 0.35;
//: cuánto tiene que sobresalir ese atraso entre todos los demás para que la ventana cuente. Medido con las pruebas: con el
//: beat colado da 38 o más; sin él, de 4 a 7. Sin esto, alguien clavado en cada golpe juntaba 4 ventanas de 10 por azar
export const PICO_MIN = 12;
//: ⚠️ cuántas ventanas se miran como mucho, repartidas. Este proceso también graba: mirar las 25 de una prueba trababa todo un
//: segundo. Con 12 el resultado es el mismo, y entre una y otra se le devuelve el turno a lo demás
export const VENTANAS_TOPE = 12;
//: hasta cuánto por debajo de la voz se oye
export const AUDIBLE_DB = -32;
const SILENCIO_DB = -62;
const GRAVE = 150, AGUDO = 3400;      // lo que dejan pasar un parlante y un micrófono comunes

/** Un archivo de audio en mono a `hz`, como Float32Array. */
export function pcmDe(ruta, hz = HZ_BEAT) {
  return new Promise((ok, mal) => {
    const p = spawn('ffmpeg', ['-v', 'error', '-i', ruta, '-ac', '1', '-ar', String(hz), '-f', 'f32le', '-'],
      { stdio: ['ignore', 'pipe', 'ignore'] });
    const t = [];
    p.stdout.on('data', (d) => t.push(d));
    p.on('error', mal);
    p.on('close', (c) => {
      if (c !== 0) return mal(new Error('ffmpeg ' + c));
      const b = Buffer.concat(t);
      ok(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))));
    });
  });
}

const giros = new Map();          // los senos y cosenos de cada largo, una sola vez
function giro(n) {
  let g = giros.get(n);
  if (!g) {
    g = { c: new Float64Array(n >> 1), s: new Float64Array(n >> 1) };
    for (let k = 0; k < n >> 1; k++) { g.c[k] = Math.cos(2 * Math.PI * k / n); g.s[k] = Math.sin(2 * Math.PI * k / n); }
    giros.set(n, g);
  }
  return g;
}
/** La transformada de Fourier en el lugar (`n` potencia de 2). `inv`: la inversa, sin dividir por n. */
function fft(re, im, inv = false) {
  const n = re.length, { c, s } = giro(n), sg = inv ? 1 : -1;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let l = 2; l <= n; l <<= 1) {
    const h = l >> 1, paso = n / l;
    for (let i = 0; i < n; i += l) for (let k = 0; k < h; k++) {
      const x = i + k, y = x + h, co = c[k * paso], se = sg * s[k * paso];
      const r = re[y] * co - im[y] * se, m = re[y] * se + im[y] * co;
      re[y] = re[x] - r; im[y] = im[x] - m; re[x] += r; im[x] += m;
    }
  }
}

const dbDe = (x, a = 0, z = x.length) => {
  let s = 0;
  for (let i = a; i < z; i++) s += x[i] * x[i];
  return 10 * Math.log10(s / Math.max(1, z - a) + 1e-12);
};

/** El atraso (en muestras) con que mejor aparece `beat` en `mic[ini, ini + W)`, o null si ahí no hay nada que mirar. */
function atrasoEn(mic, beat, ini, W, L, hz) {
  if (dbDe(mic, ini, ini + W) < SILENCIO_DB) return null;
  let N = 1;
  while (N < W + L) N <<= 1;
  const xr = new Float64Array(N), xi = new Float64Array(N), yr = new Float64Array(N), yi = new Float64Array(N);
  let hay = 0;
  for (let i = 0; i < W; i++) xr[i] = mic[ini + i];
  for (let i = 0; i < W + L; i++) { const v = beat[ini - L + i] || 0; yr[i] = v; hay += v * v; }
  if (10 * Math.log10(hay / (W + L) + 1e-12) < SILENCIO_DB) return null;
  fft(xr, xi); fft(yr, yi);
  const a = Math.floor(GRAVE * N / hz), z = Math.ceil(AGUDO * N / hz);
  for (let k = 0; k < N; k++) {
    const f = k <= N / 2 ? k : N - k;
    const r = xr[k] * yr[k] + xi[k] * yi[k], m = xr[k] * yi[k] - xi[k] * yr[k];
    const d = Math.hypot(r, m);
    // cada frecuencia pesa igual: la voz, por fuerte que sea, tapa sólo las suyas
    if (f < a || f > z || d < 1e-12) { xr[k] = 0; xi[k] = 0; } else { xr[k] = r / d; xi[k] = m / d; }
  }
  fft(xr, xi, true);
  let mejor = 0, p = 0, s = 0;
  for (let i = 0; i <= L; i++) { const v = Math.abs(xr[i]); s += v * v; if (v > mejor) { mejor = v; p = i; } }
  return { a: L - p, pico: mejor / Math.sqrt(s / (L + 1) + 1e-30) };
}

/** Cuánto suena el beat adentro del micrófono, en dBFS, sabiendo el atraso: la parte del micrófono que el beat explica. */
async function nivelDelBeat(mic, beat, atraso, W = 1024) {
  const n = W / 2 + 1;
  const sxx = new Float64Array(n), syy = new Float64Array(n), cr = new Float64Array(n), ci = new Float64Array(n);
  let K = 0;
  for (let i = Math.max(0, atraso); i + W <= mic.length && i - atraso + W <= beat.length; i += W / 2) {
    if (dbDe(mic, i, i + W) < SILENCIO_DB) continue;
    const xr = new Float64Array(W), xi = new Float64Array(W), yr = new Float64Array(W), yi = new Float64Array(W);
    for (let j = 0; j < W; j++) { const h = 0.5 - 0.5 * Math.cos(2 * Math.PI * j / W); xr[j] = mic[i + j] * h; yr[j] = beat[i - atraso + j] * h; }
    fft(xr, xi); fft(yr, yi);
    for (let k = 0; k < n; k++) {
      sxx[k] += xr[k] ** 2 + xi[k] ** 2; syy[k] += yr[k] ** 2 + yi[k] ** 2;
      cr[k] += xr[k] * yr[k] + xi[k] * yi[k]; ci[k] += xi[k] * yr[k] - xr[k] * yi[k];
    }
    K++;
    // de una vez trababa el proceso 150 ms, y este proceso también graba (con más de `RAFAGA_MS` se nota en la pista)
    if (K % 16 === 0) await new Promise((s) => setImmediate(s));
  }
  if (K < 8) return null;
  let s = 0;
  for (let k = 1; k < n - 1; k++) if (syy[k] > 1e-12) s += Math.max(0, (cr[k] ** 2 + ci[k] ** 2) / syy[k] - sxx[k] / K);
  // de la suma del espectro a la potencia media (dos mitades, y la ventana de Hann se lleva 3/8)
  return 10 * Math.log10(2 * s / (K * W * W * 0.375) + 1e-12);
}

/**
 * ¿Está `beat` adentro de `mic`? Los dos en Float32Array a `hz`, y los dos desde el momento en que el beat empezó a sonar.
 * `voz_db` es el volumen de la voz de la persona (calidad.js), para saber si lo que se cuela se oye.
 * Devuelve `{ colado, atraso_ms, parte, pico, ventanas, db, bajo_voz }`.
 */
export async function beatColado(mic, beat, { hz = HZ_BEAT, voz_db = null } = {}) {
  const W = Math.round(VENTANA_S * hz), H = Math.round(SALTO_S * hz), L = Math.round(ATRASO_MAX_S * hz);
  // las ventanas donde el micrófono mandó algo, repartidas por toda la prueba (también la intro, cuando la persona calla)
  let vs = [];
  for (let i = 0; i + W <= mic.length && i < beat.length; i += H) if (dbDe(mic, i, i + W) >= SILENCIO_DB) vs.push(i);
  if (vs.length > VENTANAS_TOPE) vs = Array.from({ length: VENTANAS_TOPE }, (_, k) => vs[Math.round(k * (vs.length - 1) / (VENTANAS_TOPE - 1))]);
  const at = [];
  for (const i of vs) {
    const x = atrasoEn(mic, beat, i, W, L, hz);
    if (x != null) at.push(x);
    await new Promise((s) => setImmediate(s));
  }
  const tol = MISMO_ATRASO_MS * hz / 1000;
  let grupo = [];
  const claras = at.filter((x) => x.pico >= PICO_MIN);
  for (const c of claras) { const g = claras.filter((x) => Math.abs(x.a - c.a) <= tol); if (g.length > grupo.length) grupo = g; }
  const parte = at.length ? grupo.length / at.length : 0;
  const picos = (grupo.length ? grupo : at).map((x) => x.pico).sort((a, b) => a - b), pico = picos[picos.length >> 1] || 0;
  const out = { colado: false, pico, atraso_ms: null, parte, ventanas: at.length, db: null, bajo_voz: null };
  if (grupo.length < VENTANAS_MIN || parte < PARTE_MIN) return out;
  const atraso = grupo.map((x) => x.a).sort((a, b) => a - b)[grupo.length >> 1];
  out.atraso_ms = Math.round(atraso * 1000 / hz);
  out.db = await nivelDelBeat(mic, beat, atraso);
  if (out.db != null && voz_db != null) out.bajo_voz = out.db - voz_db;
  out.colado = out.bajo_voz == null || out.bajo_voz >= AUDIBLE_DB;
  return out;
}
