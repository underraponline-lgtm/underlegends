// 🎚️ JUNTAR LAS VOCES EN UN SOLO AUDIO, Y PARTIRLO SI NO ENTRA EN DISCORD. Lo hace ffmpeg.
//
// Las pistas de `PistaOpus` arrancan todas en el segundo 0 de la grabación, así que mezclar es sumarlas: `amix` sin
// normalizar (con `normalize` cada voz bajaría a 1/N y con 31 personas en la llamada no se oiría a nadie) y un
// limitador al final para que dos gritando juntos no saturen.
//
// 🎛️ CADA VOZ AL MISMO VOLUMEN ANTES DE SUMAR (21/11/2026; Dlx: «¿hay algo que se pueda hacer para personas que se
// escuchan mal?»). `sonoridad()` mide cada pista en LUFS —con compuerta, así el silencio rellenado no cuenta— y
// `mezclar()` le aplica la ganancia que la lleva a `VOZ_LUFS` (la música de los bots, a `MUSICA_LUFS`: queda debajo de
// las voces), con un tope de ±`GANANCIA_MAX`: una voz casi muda subida 30 dB sería sólo ruido. Antes, un pasa-altos
// a 80 Hz saca el retumbe (golpes al micrófono, ventiladores) que no es voz. Y al final un limitador a −1 dB: la
// prueba del 21/11 tenía el pico en +0,2 dB.
//
// ⚠️ NO HAY REDUCCIÓN DE RUIDO A PROPÓSITO: Discord ya la hace (Krisp) antes de mandar, y la medición de la prueba dio
// −91 dB entre frase y frase. Sumar otra encima suele dejar la voz «con agua».

import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';

//: la calidad de la mezcla: Opus estéreo a 64 kbps ≈ 29 MB por hora
export const KBPS = 64;

function ffmpeg(args, ms = 0) {
  return new Promise((ok, mal) => {
    const p = spawn('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    const reloj = ms > 0 ? colgado(p, ms, mal) : null;
    p.stderr.on('data', (d) => { err += d; if (err.length > 8000) err = err.slice(-4000); });
    p.on('error', (e) => { clearTimeout(reloj); mal(e); });
    p.on('close', (c) => { clearTimeout(reloj); c === 0 ? ok() : mal(new Error('ffmpeg ' + c + ': ' + err.slice(-400))); });
  });
}

// ⏱️ UN ffmpeg COLGADO NO PUEDE FRENAR LA ENTREGA (12/12/2026). La mezcla de una batalla corre ANTES de `limpiar()` y de
// mandar la lista a Logs: si un ffmpeg se queda esperando (una pista truncada, un disco lleno), el evento entero se
// quedaba sin entrega. Los de una batalla (`medirTramo()`, `mezclarTramo()`) llevan tope: lo matan y tiran un error, y
// index.js corta ese clip de la mezcla de todos, como antes. El tope es holgado a propósito (decodificar 600 s cuesta
// ~3 s): sólo tiene que separar «lento» de «colgado»
export const TRAMO_TOPE_S = (dur) => 60 + 0.5 * Math.max(0, Number(dur) || 0);
function colgado(p, ms, mal) {
  return setTimeout(() => {
    try { p.kill('SIGKILL'); } catch (e) { /* ya terminó */ }
    mal(new Error(`ffmpeg colgado: ${Math.round(ms / 1000)} s sin terminar`));
  }, ms);
}

/** ⚔️ Un pedazo de un audio, de `desde` a `hasta` segundos, sin volver a codificar (`batallas.js`). */
export async function cortar(ruta, desde, hasta, salida) {
  await ffmpeg(['-ss', String(Math.max(0, desde)), '-i', ruta, '-t', String(Math.max(1, hasta - desde)), '-c', 'copy', salida]);
  return salida;
}

/** Lo que dura un audio, en segundos. */
export function duracion(ruta) {
  return Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', ruta])
    .toString().trim()) || 0;
}

export const VOZ_LUFS = -19;
export const MUSICA_LUFS = -27;
export const GANANCIA_MAX = 15;

/** La sonoridad integrada de un audio (LUFS), o null si no tiene nada que medir. */
export function sonoridad(ruta) {
  return new Promise((ok) => {
    const p = spawn('ffmpeg', ['-nostats', '-i', ruta, '-af', 'ebur128', '-f', 'null', '-'], { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => { err += d; if (err.length > 2e6) err = err.slice(-1e5); });
    p.on('error', () => ok(null));
    p.on('close', () => {
      const m = err.slice(err.lastIndexOf('Summary:')).match(/I:\s*(-?[0-9.]+) LUFS/);
      const v = m ? Number(m[1]) : null;
      ok(v == null || v <= -69 ? null : v);
    });
  });
}

/** La ganancia (dB) que lleva una pista de `lufs` al objetivo, con su tope. */
export function ganancia(lufs, musica = false) {
  if (lufs == null) return 0;
  const g = (musica ? MUSICA_LUFS : VOZ_LUFS) - lufs;
  return Math.max(-GANANCIA_MAX, Math.min(GANANCIA_MAX, Math.round(g * 10) / 10));
}

/**
 * Mezcla las pistas en `salida` (.ogg Opus). `cada` (opcional, en el mismo orden): `{ db, musica }` — la ganancia de
 * esa pista y si es la música de un bot (a ésa no se le corta el grave).
 */
export async function mezclar(rutas, salida, cada = []) {
  if (!rutas.length) throw new Error('no hay pistas');
  const ins = rutas.flatMap((r) => ['-i', r]);
  const prep = rutas.map((_, i) => {
    const c = cada[i] || {};
    // 🗜️ Y UN COMPRESOR SUAVE POR VOZ (28/11/2026, Dlx: «que detecte la voz del usuario mejor en caso de que se le escuche
    // bajo»). La ganancia de arriba es UNA para toda la grabación: si alguien se aleja del micrófono a mitad de la batalla,
    // esa parte queda baja igual. El compresor (desde −24 dBFS, 3:1) junta lo bajo con lo alto dentro de la misma voz, y
    // su ganancia de compensación sube lo bajo; el limitador del final sigue cuidando los picos. A la música no
    return `[${i}:a]${c.musica ? '' : 'highpass=f=80,'}volume=${(c.db || 0).toFixed(1)}dB`
      + `${c.musica ? '' : ',acompressor=threshold=0.063:ratio=3:attack=15:release=250:makeup=1.6'}[v${i}]`;
  });
  const todas = rutas.map((_, i) => `[v${i}]`).join('');
  const filtro = prep.join(';') + ';' + todas
    + (rutas.length > 1 ? `amix=inputs=${rutas.length}:duration=longest:normalize=0,` : 'anull,')
    // 🔊 −2 dBFS (21/11/2026): con 0,89 (−1 dB) la grabación de DESGRACIAS EN TOKYO VOL 32 dio +0,3 dBFS de pico verdadero
    // y 4 muestras al tope en 2 horas: Opus pasa un poco el límite que le llega. Inaudible, pero el margen va antes del códec
    + 'alimiter=limit=0.79:level=false';
  await ffmpeg([...ins, '-filter_complex', filtro, '-ac', '2', '-c:a', 'libopus', '-b:a', KBPS + 'k', salida]);
  return salida;
}

// ⚔️🎚️ UNA BATALLA, DE SUS PISTAS (06/12/2026; Dlx: «que en el audio de la batalla SÓLO se oiga al host y a los raperos (y
// el beat)», P5, y «el beat a su volumen normal», P2). Lo que decide qué pistas y con qué ganancia vive en clip.js; acá,
// las dos cosas que hacen falta de ffmpeg:
//   · `medirTramo()`: decodifica UNA pista en la ventana de la batalla y devuelve su RMS cada 50 ms (la voz por energía,
//     `vozEnergia()` de batallas.js) y su energía ponderada K cada 100 ms (BS.1770: la sonoridad, en JS, porque el filtro
//     ebur128 de ffmpeg cuesta 4 veces la decodificación: 13 s de CPU contra 3,3 por 600 s, medido el 06/12)
//   · `mezclarTramo()`: la mezcla de esas pistas con `-ss`/`-t` POR ENTRADA, recodificada una vez. El corte de hoy
//     (`cortar()`, `-c copy`) arranca en la página Ogg anterior: hasta 0,99 s antes que `desde` en 12 de 59 clips del 06/12.
//     Decodificando desde `desde` el corrimiento medido es 0,000 s
//: los cuadros del RMS y los bloques de la sonoridad (BS.1770 integra bloques de 400 ms que avanzan de a 100)
export const CUADRO_S = 0.05;
export const BLOQUE_S = 0.1;
//: 🕰️ y los cuadros finos (19/12/2026): con 50 ms no se mide un desfase de 80 (clip.js `retraso()`)
export const FINO_S = 0.01;
// ⚡ A 16 kHz Y NO A 48 (06/12/2026): un tercio de las muestras en JS. El filtro K se recalcula para esa frecuencia (las
// fórmulas de libebur128, que dan los coeficientes de la norma a 48 kHz) y, medido contra ebur128 de ffmpeg, la voz da lo
// mismo (±0,05 LU) y los beats ±0,3 LU: lo que se pierde arriba de 8 kHz casi no suma sonoridad. Para una banda de 3 a 7
// LU alcanza de sobra. Y es la misma frecuencia que mide calidad.js
const HZ_MEDIR = 16000;
/** El filtro K de BS.1770 a `fs` Hz: el estante de +4 dB arriba de 1,7 kHz y el pasa-altos de 38 Hz (libebur128). */
export function filtroK(fs) {
  let f0 = 1681.974450955533, Q = 0.7071752369554196, K = Math.tan(Math.PI * f0 / fs);
  const Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** 0.4996667741545416, a0 = 1 + K / Q + K * K;
  const k1 = [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0];
  f0 = 38.13547087602444; Q = 0.5003270373238773; K = Math.tan(Math.PI * f0 / fs);
  const k2 = [1, -2, 1, 2 * (K * K - 1) / (1 + K / Q + K * K), (1 - K / Q + K * K) / (1 + K / Q + K * K)];
  return [k1, k2];
}
const [K1, K2] = filtroK(HZ_MEDIR);

/**
 * Decodifica `dur` segundos de `ruta` desde `desde`, en mono a `HZ_MEDIR`, y devuelve `{rms, k}`: el RMS en dBFS de cada
 * `CUADRO_S` y la energía ponderada K de cada `BLOQUE_S` duplicada (BS.1770 suma los dos canales, y una voz de Discord es
 * la misma en los dos: así da lo mismo que ebur128 sobre la pista estéreo). ⚠️ En mono también la música de un bot:
 * medido el 06/12 con los beats de voz/beats, −18,3 LUFS en mono contra −18,5 en estéreo (0,2 LU), y en estéreo cuesta el
 * doble. Procesa a medida que llega: no guarda el audio.
 * 😂 (13/12/2026) Y `zcr`: en cada `CUADRO_S`, qué fracción de las muestras cambia de signo. Cuesta una comparación por
 * muestra y es lo que separa el «h» soplado de una risa («ja-ja-ja» es aire entre golpes de voz) de una vocal sostenida:
 * lo lee oyentes.js para las pistas de los que no rapean, y el motor marca ahí las risas.
 */
export function medirTramo(ruta, desde, dur) {
  return new Promise((ok, mal) => {
    const p = spawn('ffmpeg', ['-v', 'error', '-ss', String(Math.max(0, desde)), '-t', String(Math.max(0.1, dur)), '-i', ruta,
      '-ac', '1', '-ar', String(HZ_MEDIR), '-f', 's16le', '-'], { stdio: ['ignore', 'pipe', 'pipe'] });
    const reloj = colgado(p, TRAMO_TOPE_S(dur) * 1000, mal);
    const porCuadro = Math.round(HZ_MEDIR * CUADRO_S), porBloque = Math.round(HZ_MEDIR * BLOQUE_S);
    const rms = [], k = [], zcr = [], fino = [], porFino = Math.round(HZ_MEDIR * FINO_S);
    const [a0, a1, a2, a3, a4] = K1, [b0, b1, b2, b3, b4] = K2;
    // el estado de los dos filtros (forma directa I) y las sumas, entre un pedazo y el siguiente (`xs`: el signo de la
    // muestra anterior, `cC`: los cruces del cuadro)
    const e = { x1: 0, x2: 0, y1: 0, y2: 0, w1: 0, w2: 0, z1: 0, z2: 0, sC: 0, nC: 0, sB: 0, nB: 0, xs: 0, cC: 0, sF: 0, nF: 0 };
    let resto = null, err = '';
    p.stdout.on('data', (d) => {
      let b = resto ? Buffer.concat([resto, d]) : d;
      const n = b.length >> 1;
      resto = b.length & 1 ? Buffer.from(b.subarray(b.length - 1)) : null;
      if (b.byteOffset & 1) b = Buffer.from(b.subarray(0, n * 2));
      const s16 = new Int16Array(b.buffer, b.byteOffset, n);
      // ⚡ todo en variables locales: leer y escribir las de afuera en cada muestra era 3 veces más lento (medido)
      let { x1, x2, y1, y2, w1, w2, z1, z2, sC, nC, sB, nB, xs, cC, sF, nF } = e;
      for (let i = 0; i < n; i++) {
        const x = s16[i] / 32768;
        const y = a0 * x + a1 * x1 + a2 * x2 - a3 * y1 - a4 * y2;
        x2 = x1; x1 = x; y2 = y1; y1 = y;
        const z = b0 * y + b1 * w1 + b2 * w2 - b3 * z1 - b4 * z2;
        w2 = w1; w1 = y; z2 = z1; z1 = z;
        sB += z * z;
        sC += x * x;
        sF += x * x;
        if (++nF === porFino) { fino.push(sF > 0 ? Math.max(-90, 10 * Math.log10(sF / nF)) : -90); sF = 0; nF = 0; }
        // el cero exacto (el relleno de silencio) no es un cruce: sin esto el silencio sería «ruido»
        if (x !== 0) { const sg = x > 0 ? 1 : -1; if (xs && sg !== xs) cC++; xs = sg; }
        if (++nC === porCuadro) { rms.push(sC > 0 ? 10 * Math.log10(sC / nC) : -120); zcr.push(cC / nC); sC = 0; nC = 0; cC = 0; }
        if (++nB === porBloque) { k.push(2 * sB / nB); sB = 0; nB = 0; }
      }
      Object.assign(e, { x1, x2, y1, y2, w1, w2, z1, z2, sC, nC, sB, nB, xs, cC, sF, nF });
    });
    p.stderr.on('data', (d) => { err += d; if (err.length > 4000) err = err.slice(-2000); });
    p.on('error', (e) => { clearTimeout(reloj); mal(e); });
    p.on('close', (c) => {
      clearTimeout(reloj);
      c === 0 ? ok({ rms: Float32Array.from(rms), k: Float64Array.from(k), zcr: Float32Array.from(zcr), fino: Float32Array.from(fino) }) : mal(new Error('ffmpeg ' + c + ': ' + err.slice(-300)));
    });
  });
}

/**
 * La sonoridad integrada (LUFS, BS.1770) de la energía ponderada K de `medirTramo()` (`k`, un valor cada `BLOQUE_S`;
 * con varias pistas, la suma), sólo en los bloques de 400 ms que caen adentro de `adentro(t0, t1)` (segundos del clip),
 * con las dos compuertas: −70 LUFS y 10 LU debajo de lo que quedó. `null` si no hay qué medir.
 */
export function sonoridadDe(k, adentro = () => true) {
  const ms = [];
  for (let j = 0; j + 4 <= (k ? k.length : 0); j++) {
    if (!adentro(j * BLOQUE_S, (j + 4) * BLOQUE_S)) continue;
    ms.push((k[j] + k[j + 1] + k[j + 2] + k[j + 3]) / 4);
  }
  const lufs = (x) => -0.691 + 10 * Math.log10(x);
  const abs = ms.filter((x) => x > 0 && lufs(x) > -70);
  if (!abs.length) return null;
  const rel = lufs(abs.reduce((s, x) => s + x, 0) / abs.length) - 10;
  const queda = abs.filter((x) => lufs(x) > rel);
  return queda.length ? Math.round(lufs(queda.reduce((s, x) => s + x, 0) / queda.length) * 10) / 10 : null;
}

/**
 * 🚪 La compuerta de una pista: `tramos` (`[[a, z]]`, segundos del clip) a su volumen y lo demás `piso_db` abajo, con
 * rampas de `RAMPA_S` (sin clics). Para el micrófono abierto y para quien sólo entra en sus turnos (clip.js).
 */
export const RAMPA_S = 0.12;
export function compuerta(tramos, piso_db = -90) {
  const n = (x) => x.toFixed(3), piso = piso_db <= -90 ? 0 : 10 ** (piso_db / 20);
  const abre = (tramos || []).map(([a, z]) => `clip(min((t-${n(a)})/${RAMPA_S}+1,(${n(z)}-t)/${RAMPA_S}+1),0,1)`).join('+') || '0';
  return `asetnsamples=n=480,volume=volume='${piso.toFixed(5)}+${(1 - piso).toFixed(5)}*min(1,${abre})':eval=frame`;
}

/**
 * La mezcla de una batalla: `entradas` = `[{ruta, db, musica, comp, compuerta, atraso}]` (la ganancia de cada pista, si es
 * música, el compresor `{umbral_db, makeup_db}` o nada, 🚪 `{tramos, piso_db}` o nada, y 🕰️ los segundos que esa voz llega
 * tarde: se lee desde más adelante, sin tocar velocidad ni tono), de `desde` a `desde + dur`, a `salida` (Opus estéreo a `KBPS`). Las voces
 * se suman primero y llevan UN pasa-altos a 80 Hz (el de `mezclar()`, uno solo y no uno por voz: medido, cada uno
 * cuesta como decodificar otra pista); la música no. Al final el mismo limitador que la grabación entera.
 */
export async function mezclarTramo(entradas, desde, dur, salida) {
  if (!entradas.length) throw new Error('no hay pistas');
  const ins = entradas.flatMap((e) => ['-ss', String(Math.max(0, desde + (e.atraso || 0))), '-t', String(dur), '-i', e.ruta]);
  const cad = (e, i) => {
    const f = [];
    if (e.compuerta) f.push(compuerta(e.compuerta.tramos, e.compuerta.piso_db));
    if (e.db) f.push(`volume=${e.db.toFixed(1)}dB`);
    if (e.comp) {
      f.push(`acompressor=threshold=${Math.min(1, Math.max(0.001, 10 ** (e.comp.umbral_db / 20))).toFixed(4)}:ratio=3:attack=15`
        + `:release=250:makeup=${Math.min(64, Math.max(1, 10 ** (e.comp.makeup_db / 20))).toFixed(3)}`);
    }
    return `[${i}:a]${f.length ? f.join(',') : 'anull'}`;
  };
  const voces = entradas.map((e, i) => [e, i]).filter(([e]) => !e.musica);
  const musica = entradas.map((e, i) => [e, i]).filter(([e]) => e.musica);
  const partes = [];
  voces.forEach(([e, i]) => partes.push(`${cad(e, i)}[v${i}]`));
  musica.forEach(([e, i]) => partes.push(`${cad(e, i)}[m${i}]`));
  const sumar = (ls, n) => (n > 1 ? `amix=inputs=${n}:duration=longest:normalize=0` : 'anull');
  const todas = [];
  if (voces.length) {
    partes.push(voces.map(([, i]) => `[v${i}]`).join('') + sumar(null, voces.length) + ',highpass=f=80[voz]');
    todas.push('[voz]');
  }
  musica.forEach(([, i]) => todas.push(`[m${i}]`));
  partes.push(todas.join('') + sumar(null, todas.length) + ',alimiter=limit=0.79:level=false[o]');
  await ffmpeg(['-filter_complex_threads', '1', ...ins, '-filter_complex', partes.join(';'), '-map', '[o]', '-ac', '2',
    '-c:a', 'libopus', '-b:a', KBPS + 'k', '-t', String(dur), salida], TRAMO_TOPE_S(dur) * 1000);
  return salida;
}

/**
 * Parte un audio en pedazos de menos de `tope` bytes, cortando por tiempo (sin volver a codificar). Devuelve las rutas.
 * Si ya entra, devuelve `[ruta]`.
 */
export async function partir(ruta, tope) {
  const peso = fs.statSync(ruta).size;
  if (peso <= tope) return [ruta];
  const seg = Math.max(1, Math.floor(duracion(ruta) * (tope * 0.9) / peso));
  const base = ruta.replace(/\.ogg$/, '');
  await ffmpeg(['-i', ruta, '-f', 'segment', '-segment_time', String(seg), '-reset_timestamps', '1', '-c', 'copy',
    base + '_parte%02d.ogg']);
  const dir = path.dirname(ruta), pre = path.basename(base) + '_parte';
  return fs.readdirSync(dir).filter((f) => f.startsWith(pre)).sort().map((f) => path.join(dir, f));
}
