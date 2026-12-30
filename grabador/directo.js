// 📺 EL DIRECTO DE LOS EVENTOS (01/12/2026). APAGADO salvo `DIRECTO=1` en Railway.
//
// Dlx, 01/12/2026: los eventos en vivo como beneficio de los socios —SÓLO los Tier 1 (datos/niveles.json), DÍA POR MEDIO,
// el primer evento de un Tier 1 que arranca ese día—, a Kick, YouTube y Twitch a la vez y solo, a 480p y pocos cuadros;
// lo grabado queda en YouTube. Instagram y TikTok dan una clave por transmisión: Dlx la pega en el Dashboard
// («Transmitir también en Instagram/TikTok», `duenoDirectoExtra()` de bot/avisos.js) y este módulo la lee del objeto.
//
// CÓMO SE ARMA (un proceso de ffmpeg por directo, que codifica UNA vez y manda a todos):
//   · el audio es el de la llamada que ya se graba: los mismos paquetes Opus que van a cada pista (`escuchar()` de
//     index.js), sin decodificar acá —nada de librerías de Opus nuevas, como en calidad.js—. Cada voz entra a un CANAL
//     (`CanalVivo`): un Ogg Opus que se escribe en vivo a un caño de ffmpeg (`pipe:3`, `pipe:4`…), con el silencio
//     rellenado como en ogg.js, así todos los canales corren al mismo reloj y ffmpeg los suma con `amix`. Hay `VOCES`
//     canales para la gente y `MUSICA` para los bots de música (el beat), que van más bajo: el mismo reparto que la mezcla
//     de la entrega (mezcla.js), en vivo. Una voz que se calla `LIBRE_MS` deja su canal para otra
//   · la imagen es la del VS de la batalla que se está jugando (la que el bot en vivo ya anunció en el chat: `directoCiclo()`
//     del Worker); sin VS, una placa con el nombre del evento. Va como JPEG por otro caño (`image2pipe`) `FPS` veces por
//     segundo: cambiarla es mandar otra, sin archivos que se pisen
//   · se codifica UNA vez (H.264 854×480, `FPS` cuadros, un cuadro clave cada `GOP_S` s, AAC 128k) y el muxer `tee` lo
//     manda a cada plataforma con `onfail=ignore`: si Twitch rechaza la clave, Kick y YouTube siguen. Con Instagram/TikTok
//     va además una copia VERTICAL (480×854, la misma imagen con bandas): es un segundo codificador, y con 3 cuadros por
//     segundo de una imagen quieta cuesta poco (ver `directo_prueba.js --medir`)
//
// CUÁNDO (`elegir()`): un evento de un Tier 1 que está en el calendario (un anuncio del vigía) con hora de HOY en el este,
// con al menos `MIN_INSCRITOS` anotados, que el grabador está grabando ahora (no en pausa), y cuyas batallas ya arrancaron
// (un VS de ese servidor ya anunciado en el chat, de después de `ANTES_MIN` antes de su hora). El primero que cumple todo
// eso se transmite y queda ANOTADO (`directo.json`, en la carpeta de las grabaciones: el volumen de Railway): ese día sólo
// ése, y el siguiente no toca (`DIAS_ENTRE`). Termina cuando el grabador deja de grabar (terminó el evento, se vació la
// llamada, la sacaron) o cuando la llamada lleva `FIN_S` vacía o el evento `FIN_S` terminado. ⚠️ NUNCA SIN GRABAR: el
// audio sale de la grabación, y sin grabación no hay directo.
//
// 🔒 LAS CLAVES NO SE IMPRIMEN NUNCA: lo que ffmpeg dice pasa por `tapar()` antes del log, y el log dice a qué plataformas
// va, no a qué dirección.
//
// 🧪 `DIRECTO_PRUEBA=<carpeta>`: en vez de RTMP, un .flv por plataforma en esa carpeta. `node directo_prueba.js` lo usa.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { SILENCIO, HZ, muestrasDe, pagina, lazosDe, POR_PAGINA } from './ogg.js';

const num = (s, d) => (Number.isFinite(Number(s)) && String(s).trim() !== '' ? Number(s) : d);
const MIN = 60000;

//: el tamaño y los cuadros: 480p a 3 cuadros por segundo (Dlx: «480p, low fps»). Una imagen quieta no pide más
export const ANCHO = 854, ALTO = 480;
//: un cuadro clave cada 2 s: lo piden Twitch, YouTube y Kick
export const GOP_S = 2;
export const KBPS_AUDIO = 128;
//: cuántos canales de voz y de música se suman a la vez (`CanalVivo`). En una batalla hablan dos y el presentador
export const VOCES = 5, MUSICA = 1;
//: cada cuánto se escribe a ffmpeg, y cuánto se espera un paquete antes de darlo por silencio (el vaivén de la red)
export const TICK_MS = 100, RETRASO_MS = 120;
//: una voz callada esto deja su canal libre; y lo que se junta de una voz que no entra en el reloj se tira (latencia)
export const LIBRE_MS = 1500, COLA_MAX = 50;
//: las reglas de cuándo (ver arriba)
export const MIN_INSCRITOS = 2, ANTES_MIN = 30, DIAS_ENTRE = 2, FIN_S = 120;
//: cuántas veces se vuelve a arrancar ffmpeg si se cae en medio del mismo evento
export const REINTENTOS = 5;
//: de dónde salen los Tier 1 y la sigla de cada servidor: el repo público, que el ciclo mantiene (bot/tiers.py)
export const RAW = 'https://raw.githubusercontent.com/underraponline-lgtm/underlegends/main/datos/';
export const YOUTUBE_URL = 'rtmp://a.rtmp.youtube.com/live2';
export const TWITCH_URL = 'rtmp://live.twitch.tv/app';
//: el color de la Liga para la placa (el mismo de los embeds del bot)
const ACENTO = '0xE41373', FONDO = '0x0b0b12';

/** «2026-12-01», el día en hora del este. */
export function diaET(t = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(t));
}
/** Cuántos días hay de `a` a `b` («AAAA-MM-DD»). */
export function diasEntre(a, b) {
  const d = (x) => Date.UTC(...String(x).split('-').map((y, i) => Number(y) - (i === 1 ? 1 : 0)));
  return Math.round((d(b) - d(a)) / 86400000);
}
/**
 * ¿Hoy se transmite? `'libre'` (no se transmitió ni hoy ni ayer: el primero que cumpla), `'mismo'` (hoy ya hubo uno:
 * sólo ése puede seguir, `estado.ev`) o `'no'` (ayer hubo: día por medio).
 */
export function tocaHoy(estado, hoy) {
  if (!estado || !estado.dia) return 'libre';
  if (estado.dia === hoy) return 'mismo';
  return diasEntre(estado.dia, hoy) >= DIAS_ENTRE ? 'libre' : 'no';
}

/** Tapa cada secreto que aparezca en un texto (lo que dice ffmpeg puede traer la dirección con la clave). */
export function tapar(texto, secretos) {
  let s = String(texto || '');
  for (const x of secretos || []) if (x && String(x).length >= 4) s = s.split(String(x)).join('***');
  return s;
}

/**
 * Los destinos de este directo: `[{pl, url, vertical}]`. Una plataforma sin su clave no va (Kick pide la dirección y la
 * clave: cada cuenta tiene la suya). `extra` es la de Instagram/TikTok del día (`directoCiclo()`), que va en vertical.
 * Con `prueba` (una carpeta), un .flv por plataforma en vez de RTMP.
 */
export function destinos(E, extra = null, prueba = '') {
  const out = [];
  const une = (base, clave) => String(base).replace(/\/+$/, '') + '/' + String(clave).replace(/^\/+/, '');
  if (E.KICK_STREAM_URL && E.KICK_STREAM_KEY) out.push({ pl: 'kick', url: une(E.KICK_STREAM_URL, E.KICK_STREAM_KEY) });
  if (E.YOUTUBE_STREAM_KEY) out.push({ pl: 'youtube', url: une(E.YOUTUBE_STREAM_URL || YOUTUBE_URL, E.YOUTUBE_STREAM_KEY) });
  if (E.TWITCH_STREAM_KEY) out.push({ pl: 'twitch', url: une(E.TWITCH_STREAM_URL || TWITCH_URL, E.TWITCH_STREAM_KEY) });
  if (extra && extra.url && extra.clave && ['instagram', 'tiktok'].includes(extra.pl)) {
    out.push({ pl: extra.pl, url: une(extra.url, extra.clave), vertical: E.DIRECTO_VERTICAL !== '0' });
  }
  if (!prueba) return out;
  // 🧪 a archivos: los mismos destinos (o uno solo, si no hay ninguna clave cargada)
  const base = out.length ? out : [{ pl: 'prueba' }];
  return base.map((d) => ({ pl: d.pl, url: path.join(prueba, d.pl + (d.vertical ? '-vertical' : '') + '.flv').replace(/\\/g, '/'),
    vertical: !!d.vertical, archivo: true }));
}
/** Los secretos de esos destinos, para `tapar()`: las claves y las direcciones enteras. */
export function secretosDe(E, extra) {
  return [E.KICK_STREAM_KEY, E.YOUTUBE_STREAM_KEY, E.TWITCH_STREAM_KEY, extra && extra.clave, E.KICK_STREAM_URL].filter(Boolean);
}

/** Escapa para el muxer `tee`, que parte los destinos con `|` y sus opciones con `[…]`, y saca una capa de `\` y `'`. */
const escTee = (s) => String(s).replace(/([\\'|[\]])/g, '\\$1');

/**
 * El destino del muxer `tee`: `[f=flv:onfail=ignore:select=…]dirección|…`. El `select` va entre comillas escapadas: el
 * `tee` las quita una vez al partir los destinos y otra al leer las opciones (los `:` de `v:0` son separadores).
 */
export function teeSpec(dests) {
  return dests.map((d) => `[f=flv:onfail=ignore:flvflags=no_duration_filesize:select=\\'${d.vertical ? 'v:1,a:1' : 'v:0,a:0'}\\']`
    + escTee(d.url)).join('|');
}

/**
 * Los argumentos de ffmpeg: `voces + musica` entradas Ogg Opus por `pipe:3…`, la imagen por el caño que sigue, y una sola
 * salida `tee`. Con algún destino vertical, el video y el audio se parten en dos y van dos codificaciones.
 */
export function argsFfmpeg({ dests, voces = VOCES, musica = MUSICA, fps = 3, kbps = 400, vertical = false }) {
  const n = voces + musica;
  const ins = [];
  // ⏱️ con el sondeo mínimo: con el de siempre ffmpeg tardaba 5,3 s en abrir el caño de la imagen (medido: el JPEG es chico y
  // esperaba juntar 5 s), y eso es atraso del directo. Los formatos ya se saben: Ogg Opus estéreo y JPEG
  const corto = ['-analyzeduration', '1', '-probesize', '32', '-fpsprobesize', '0'];
  for (let i = 0; i < n; i++) ins.push('-thread_queue_size', '512', ...corto, '-f', 'ogg', '-i', 'pipe:' + (3 + i));
  ins.push('-thread_queue_size', '64', ...corto, '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', 'pipe:' + (3 + n));
  const f = [];
  // cada voz como en mezcla.js: sin el retumbe y con un compresor suave; la música, más baja (−8 dB, como MUSICA_LUFS
  // contra VOZ_LUFS) y sin tocarle el grave
  for (let i = 0; i < n; i++) {
    f.push(`[${i}:a]` + (i < voces ? 'highpass=f=80,acompressor=threshold=0.063:ratio=3:attack=15:release=250:makeup=1.6' : 'volume=-8dB')
      + `[c${i}]`);
  }
  f.push([...Array(n).keys()].map((i) => `[c${i}]`).join('') + `amix=inputs=${n}:duration=longest:normalize=0,alimiter=limit=0.79:level=false`
    + (vertical ? ',asplit=2[a0][a1]' : '[a0]'));
  f.push(`[${n}:v]scale=${ANCHO}:${ALTO}:force_original_aspect_ratio=decrease,pad=${ANCHO}:${ALTO}:(ow-iw)/2:(oh-ih)/2:color=${FONDO},`
    + `setsar=1,fps=${fps},format=yuv420p` + (vertical ? ',split=2[v0][vv]' : '[v0]'));
  if (vertical) f.push(`[vv]scale=${ALTO}:-2,pad=${ALTO}:${ANCHO}:(ow-iw)/2:(oh-ih)/2:color=${FONDO},setsar=1,format=yuv420p[v1]`);
  const gop = String(Math.max(1, Math.round(fps * GOP_S)));
  const video = (k) => [`-c:v:${k}`, 'libx264', `-preset:v:${k}`, 'veryfast', `-tune:v:${k}`, 'stillimage', `-profile:v:${k}`, 'main',
    // sin cuadros B: menos atraso, y es lo que piden Instagram y Kick
    `-g:v:${k}`, gop, `-keyint_min:v:${k}`, gop, `-bf:v:${k}`, '0', `-sc_threshold:v:${k}`, '0', `-b:v:${k}`, kbps + 'k', `-maxrate:v:${k}`, kbps + 'k',
    `-bufsize:v:${k}`, (2 * kbps) + 'k'];
  const audio = (k) => [`-c:a:${k}`, 'aac', `-b:a:${k}`, KBPS_AUDIO + 'k', `-ar:a:${k}`, '48000', `-ac:a:${k}`, '2'];
  // `-v info` por `-benchmark` (lo que gastó, al final): ese nivel también imprime los destinos, y por eso `errores()` tapa
  return ['-hide_banner', '-nostdin', '-nostats', '-v', 'info', '-benchmark', '-y', ...ins, '-filter_complex', f.join(';'),
    '-map', '[v0]', '-map', '[a0]', ...(vertical ? ['-map', '[v1]', '-map', '[a1]'] : []),
    ...video(0), ...audio(0), ...(vertical ? [...video(1), ...audio(1)] : []),
    // ⚠️ el `tee` no le avisa al codificador que FLV quiere la cabecera aparte: sin esto, H.264 sin avcC y nadie lo reproduce
    '-flags', '+global_header', '-r', String(fps), '-f', 'tee', teeSpec(dests)];
}

// ── el audio: un Ogg Opus por canal, escrito en vivo ──────────────────────
export class CanalVivo {
  /** @param {import('node:stream').Writable} salida el caño de ffmpeg */
  constructor(salida, serie = (Math.random() * 0xffffffff) >>> 0) {
    Object.assign(this, { salida, serie, nro: 0, muestras: 0, cola: [], dueno: null, ult: -Infinity, bytes: 0 });
    const cabeza = Buffer.alloc(19);
    cabeza.write('OpusHead', 0, 'latin1');
    cabeza[8] = 1;
    cabeza[9] = 2;
    cabeza.writeUInt32LE(HZ, 12);
    const vendor = Buffer.from('underlegends directo', 'utf8');
    const tags = Buffer.alloc(16 + vendor.length);
    tags.write('OpusTags', 0, 'latin1');
    tags.writeUInt32LE(vendor.length, 8);
    vendor.copy(tags, 12);
    this._escribir(pagina(this.serie, this.nro++, 0, [cabeza], 2));
    this._escribir(pagina(this.serie, this.nro++, 0, [tags], 0));
  }

  _escribir(b) {
    this.bytes += b.length;
    try { this.salida.write(b); } catch (e) { /* ffmpeg se fue: lo ve `Transmision` */ }
  }

  /** Un paquete de su dueño, que llegó a los `ahora` ms (`performance.now()`). */
  meter(p, ahora) {
    this.cola.push([ahora, Buffer.from(p)]);
    if (this.cola.length > COLA_MAX) this.cola.splice(0, this.cola.length - COLA_MAX);
    this.ult = ahora;
  }

  /** Escribe hasta `meta` muestras: lo que llegó hace más de `RETRASO_MS`, y silencio donde no hay. */
  avanzar(meta, ahora) {
    let ps = [], lazos = 0;
    const volcar = () => { if (ps.length) this._escribir(pagina(this.serie, this.nro++, this.muestras, ps, 0)); ps = []; lazos = 0; };
    while (this.muestras < meta) {
      let p = SILENCIO;
      if (this.cola.length && this.cola[0][0] <= ahora - RETRASO_MS) p = this.cola.shift()[1];
      if (ps.length >= POR_PAGINA || lazos + lazosDe(p) > 255) volcar();
      ps.push(p);
      lazos += lazosDe(p);
      this.muestras += muestrasDe(p) || 960;
    }
    volcar();
  }
}

// ── un directo: un proceso de ffmpeg ──────────────────────────────────────
export class Transmision {
  /**
   * @param {object} o
   * @param {Array} o.dests       `destinos()`
   * @param {Buffer} o.imagen     el primer cuadro (JPEG de 854×480: `prepararImagen()` o `placa()`)
   * @param {string[]} o.secretos para `tapar()`
   */
  constructor({ dests, imagen, secretos = [], fps = 3, kbps = 400, voces = VOCES, musica = MUSICA, anotar = console.log, ffmpeg = 'ffmpeg' }) {
    Object.assign(this, { dests, img: imagen, secretos, fps, kbps, voces, musica, anotar, bin: ffmpeg });
    this.vertical = dests.some((d) => d.vertical);
    this.err = '';
    this.cuadros = 0;
    this.sinLugar = 0;
    this.atascado = 0;
    this.fin = null;          // { code, bench } cuando ffmpeg termina
    this.parado = false;
    this._alTerminar = [];
  }

  arrancar() {
    const n = this.voces + this.musica;
    const args = argsFfmpeg({ dests: this.dests, voces: this.voces, musica: this.musica, fps: this.fps, kbps: this.kbps, vertical: this.vertical });
    this.p = spawn(this.bin, args, { stdio: ['ignore', 'ignore', 'pipe', ...Array(n + 1).fill('pipe')] });
    this.desde = performance.now();
    this.p.stderr.on('data', (d) => { this.err = (this.err + d).slice(-8000); });
    this.p.on('error', (e) => { this.err += '\n' + String(e.message || e); });
    this.p.on('close', (code) => {
      clearInterval(this.reloj);
      const b = this.err.match(/bench: utime=([\d.]+)s stime=([\d.]+)s rtime=([\d.]+)s/);
      // `pared`: de que arrancó a que terminó (el `rtime` de ffmpeg empieza después de abrir las entradas)
      this.fin = { code, pared: (performance.now() - this.desde) / 1000,
        bench: b ? { utime: Number(b[1]), stime: Number(b[2]), rtime: Number(b[3]) } : null };
      for (const f of this._alTerminar) f(this.fin);
    });
    const canal = (i) => { const s = this.p.stdio[3 + i]; s.on('error', () => {}); return new CanalVivo(s); };
    this.canales = Array.from({ length: n }, (_, i) => canal(i));
    this.caño = this.p.stdio[3 + n];
    this.caño.on('error', () => {});
    this.t0 = performance.now();
    this.reloj = setInterval(() => this.tick(), TICK_MS);
    this.tick();
    return this;
  }

  /** Cuando ffmpeg termina (por `parar()` o porque se cayó): `f({code, bench})`. */
  alTerminar(f) { if (this.fin) f(this.fin); else this._alTerminar.push(f); }

  get vivo() { return !!this.p && !this.fin; }

  /** El canal de esa voz: el suyo, uno libre o el de quien se calló hace más de `LIBRE_MS`; si no hay, `null`. */
  lugar(id, musica, ahora) {
    const grupo = musica ? this.canales.slice(this.voces) : this.canales.slice(0, this.voces);
    let c = grupo.find((x) => x.dueno === id);
    if (c) return c;
    c = grupo.find((x) => x.dueno === null)
      || grupo.filter((x) => !x.cola.length && ahora - x.ult > LIBRE_MS).sort((a, b) => a.ult - b.ult)[0];
    if (!c) { this.sinLugar++; return null; }
    c.dueno = id;
    return c;
  }

  /** Un paquete Opus de la llamada (el mismo que va a la pista de esa voz). `musica`: es de un bot. */
  paquete(id, p, musica = false) {
    if (!this.vivo || this.parado || !p || !p.length) return;
    const ahora = performance.now();
    const c = this.lugar(String(id), !!musica, ahora);
    if (c) c.meter(p, ahora);
  }

  /** La imagen nueva (JPEG): sale desde el próximo cuadro. */
  imagen(buf) { if (buf && buf.length) this.img = buf; }

  tick() {
    if (!this.vivo || this.parado) return;
    const ahora = performance.now();
    const ms = ahora - this.t0;
    // 🚰 si ffmpeg dejó de leer (la red se trabó), no se le sigue llenando la memoria: se cuenta y `Directo` lo reinicia
    if (this.caño.writableLength > 8e6 || this.canales.some((c) => c.salida.writableLength > 2e6)) { this.atascado++; return; }
    this.atascado = 0;
    const meta = Math.floor(ms * HZ / 1000);
    for (const c of this.canales) c.avanzar(meta, ahora);
    const cuadros = Math.floor(ms / 1000 * this.fps) + 1;
    while (this.cuadros < cuadros) {
      try { this.caño.write(this.img); } catch (e) { /* ffmpeg se fue */ }
      this.cuadros++;
    }
  }

  /** Corta: cierra los caños (ffmpeg termina de escribir y cierra cada destino) y, si no termina en 10 s, lo mata. */
  parar() {
    if (this.parado) return new Promise((ok) => this.alTerminar(ok));
    this.parado = true;
    clearInterval(this.reloj);
    if (!this.p) return Promise.resolve(null);
    for (const c of this.canales || []) try { c.salida.end(); } catch (e) { /* ya estaba */ }
    try { this.caño.end(); } catch (e) { /* ya estaba */ }
    const t = setTimeout(() => { try { this.p.kill('SIGKILL'); } catch (e) { /* ya no está */ } }, 10000);
    return new Promise((ok) => this.alTerminar((f) => { clearTimeout(t); ok(f); }));
  }

  /** Lo último que dijo ffmpeg, sin claves. */
  errores() { return tapar(this.err.replace(/bench:.*$/gm, '').trim(), this.secretos).slice(-600); }
}

// ── las imágenes: el VS y la placa del evento, a 854×480 ──────────────────
function correr(args, cwd) {
  return new Promise((ok, mal) => {
    const p = spawn('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'ignore', 'pipe'], cwd });
    let err = '';
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', mal);
    p.on('close', (c) => (c === 0 ? ok() : mal(new Error('ffmpeg ' + c + ': ' + err.slice(-300)))));
  });
}

/** Una imagen cualquiera (archivo) como JPEG de 854×480 con bandas: lo que entra al caño de la imagen. */
export async function prepararImagen(entrada, carpeta) {
  const sal = path.join(carpeta, 'cuadro-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6) + '.jpg');
  await correr(['-i', entrada, '-vf', `scale=${ANCHO}:${ALTO}:force_original_aspect_ratio=decrease,pad=${ANCHO}:${ALTO}:(ow-iw)/2:(oh-ih)/2:color=${FONDO}`,
    '-frames:v', '1', '-q:v', '3', sal]);
  const b = fs.readFileSync(sal);
  fs.rmSync(sal, { force: true });
  return b;
}

/** La primera fuente que exista (Railway: la de `fonts-dejavu-core` del Dockerfile), o null: la placa sale sin texto. */
export function fuente(E = process.env) {
  for (const f of [E.DIRECTO_FUENTE, '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 'C:/Windows/Fonts/arialbd.ttf',
    '/System/Library/Fonts/Supplemental/Arial Bold.ttf']) {
    if (f && fs.existsSync(f)) return f;
  }
  return null;
}

/**
 * 🪧 La placa del evento cuando todavía no hay VS (o no llegó su imagen): «EN VIVO», el nombre del evento y el servidor.
 * El texto va por archivo (`textfile`, sin expansión) y la fuente copiada a la carpeta: así ningún nombre raro rompe el filtro.
 */
export async function placa({ arriba = 'EN VIVO', titulo = '', abajo = '' }, carpeta, E = process.env) {
  fs.mkdirSync(carpeta, { recursive: true });
  const f = fuente(E);
  const sal = 'placa-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6) + '.jpg';
  const limpio = (s, n) => String(s || '').replace(/[\u0000-\u001f]/g, ' ').replace(/[^\p{L}\p{N}\p{P}\p{Zs}+=<>|^`~$]/gu, '').trim().slice(0, n);
  const lineas = [[limpio(arriba, 30), 30, ACENTO, 140], [limpio(titulo, 60), 0, 'white', 205], [limpio(abajo, 60), 26, '0xbbbbbb', 290],
    ['underlegends.pages.dev', 20, '0x888888', 420]];
  let vf = `drawbox=x=0:y=0:w=iw:h=10:color=${ACENTO}:t=fill`;
  if (f) {
    fs.copyFileSync(f, path.join(carpeta, 'fuente.ttf'));
    lineas.forEach(([t, tam, color, y], i) => {
      if (!t) return;
      const fs0 = tam || Math.max(24, Math.min(46, Math.floor(1500 / Math.max(1, t.length))));
      fs.writeFileSync(path.join(carpeta, `l${i}.txt`), t, 'utf8');
      vf += `,drawtext=fontfile=fuente.ttf:textfile=l${i}.txt:expansion=none:fontsize=${fs0}:fontcolor=${color}:x=(w-text_w)/2:y=${y}`;
    });
  }
  await correr(['-f', 'lavfi', '-i', `color=c=${FONDO}:s=${ANCHO}x${ALTO}:d=1`, '-vf', vf, '-frames:v', '1', '-q:v', '3', sal], carpeta);
  const b = fs.readFileSync(path.join(carpeta, sal));
  fs.rmSync(path.join(carpeta, sal), { force: true });
  return b;
}

// ── cuál evento ───────────────────────────────────────────────────────────
/**
 * El evento a transmitir ahora, o `null`. Pura.
 * @param {object} o
 * @param {string} o.hoy            `diaET()`
 * @param {object} o.estado         lo de `directo.json`: `{dia, ev}`
 * @param {Map} o.tier1             guild -> sigla, de los Tier 1
 * @param {Array} o.anuncios        los de `/avisos/vivo` (`{id, sv, n, ini, cx}`)
 * @param {object} o.anotados       `{id del anuncio: [...]}`, de `/avisos/vivo`
 * @param {Map} o.activas           guild -> `{inicio}` de las grabaciones que graban ahora (no en pausa)
 * @param {(sv) => object|null} o.vsDe  el VS en juego de ese servidor (`directoCiclo()`: `{t}`)
 */
export function elegir({ hoy, estado, tier1, anuncios, anotados, activas, vsDe, minInscritos = MIN_INSCRITOS }) {
  const toca = tocaHoy(estado, hoy);
  if (toca === 'no') return null;
  const gDe = new Map([...(tier1 || new Map())].map(([g, sv]) => [sv, g]));
  const cands = [];
  for (const a of anuncios || []) {
    if (!a || a.cx || !Number(a.ini) || !a.id) continue;
    const g = gDe.get(String(a.sv || ''));
    if (!g || !activas.has(g) || diaET(Number(a.ini)) !== hoy) continue;
    if (toca === 'mismo' && estado.ev !== a.id) continue;
    const insc = ((anotados || {})[a.id] || []).length;
    if (insc < minInscritos) continue;
    // ⚔️ y que las batallas ya hayan arrancado: un VS anunciado de este evento (no de uno anterior del mismo servidor)
    const vs = vsDe(String(a.sv));
    const desde = Math.max(Number(a.ini) - ANTES_MIN * MIN, Number(activas.get(g).inicio || 0) - 10 * MIN);
    if (!vs || !(Number(vs.t) >= desde)) continue;
    cands.push({ g, sv: String(a.sv), ev: String(a.id), nombre: String(a.n || ''), ini: Number(a.ini), inscritos: insc });
  }
  cands.sort((x, y) => x.ini - y.ini);
  return cands[0] || null;
}

// ── el que decide ─────────────────────────────────────────────────────────
export class Directo {
  /**
   * @param {object} o
   * @param {object} o.env       process.env (las claves; nunca se imprimen)
   * @param {string} o.vigia     el Worker
   * @param {string} o.clave     la clave del ciclo
   * @param {string} o.carpeta   donde se anota el día (`directo.json`) y se arman las imágenes
   * @param {(texto) => Promise} o.avisar  un mensaje a Logs (sin claves)
   */
  constructor({ env = process.env, vigia, clave, carpeta, anotar = console.log, avisar = async () => {}, fetch: f = globalThis.fetch }) {
    Object.assign(this, { E: env, vigia, clave, anotar, avisar, fetch: f });
    this.carpeta = carpeta || path.join(os.tmpdir(), 'grabaciones');
    this.trabajo = path.join(os.tmpdir(), 'directo');
    this.prueba = env.DIRECTO_PRUEBA || '';
    this.fps = Math.max(1, Math.min(30, num(env.DIRECTO_FPS, 3)));
    this.kbps = Math.max(100, Math.min(4000, num(env.DIRECTO_KBPS, 400)));
    this.tx = null;           // `{tx, g, sv, ev, nombre, vs, firmaExtra, reintentos}`
    this.cache = { tiers: { t: 0, m: null }, vivo: { t: 0, d: null }, ciclo: new Map() };
    this.t = 0;
    this.yaDijo = new Set();
  }

  get archivo() { return path.join(this.carpeta, 'directo.json'); }
  leerEstado() { try { return JSON.parse(fs.readFileSync(this.archivo, 'utf8')); } catch (e) { return null; } }
  guardarEstado(x) {
    try { fs.mkdirSync(this.carpeta, { recursive: true }); fs.writeFileSync(this.archivo, JSON.stringify(x)); } catch (e) {
      this.anotar('⚠️ directo: no pude anotar el día:', String(e.message || e).slice(0, 80));
    }
  }
  /** Una vez por cosa y por día: el log no se llena con «hoy no toca». */
  decirUnaVez(k, ...x) { const kk = diaET() + ':' + k; if (!this.yaDijo.has(kk)) { this.yaDijo.add(kk); this.anotar(...x); } }

  /** Los Tier 1: `Map(guild -> sigla)`. `DIRECTO_EN` (guilds) los fija a mano; si no, del repo público, cada hora. */
  async tiers() {
    if (this.E.DIRECTO_EN) {
      const svs = String(this.E.DIRECTO_SV || '').split(',').map((x) => x.trim());
      return new Map(String(this.E.DIRECTO_EN).split(',').map((x, i) => [x.trim(), svs[i] || '']).filter((x) => /^\d{5,25}$/.test(x[0])));
    }
    if (this.cache.tiers.m && Date.now() - this.cache.tiers.t < 3600000) return this.cache.tiers.m;
    try {
      const [nv, sv] = await Promise.all(['niveles.json', 'servidores.json'].map(async (a) => {
        const r = await this.fetch(RAW + a, { signal: AbortSignal.timeout(15000) });
        if (!r.ok) throw new Error(a + ' ' + r.status);
        return r.json();
      }));
      const m = new Map();
      for (const [sigla, x] of Object.entries(sv.servidores || {})) {
        if (Number((nv.niveles || {})[sigla]) === 1 && /^\d{5,25}$/.test(String((x && x.guild_id) || ''))) m.set(String(x.guild_id), sigla);
      }
      this.cache.tiers = { t: Date.now(), m };
    } catch (e) {
      this.anotar('⚠️ directo: no pude leer los Tier 1:', String(e.message || e).slice(0, 80));
      this.cache.tiers.t = Date.now() - 3000000;   // se reintenta en 10 min, con lo último que había
    }
    return this.cache.tiers.m || new Map();
  }

  /** `/avisos/vivo` (público, con 30 s de borde): los anuncios y sus anotados. Cada minuto como mucho. */
  async vivo() {
    if (this.cache.vivo.d && Date.now() - this.cache.vivo.t < 60000) return this.cache.vivo.d;
    this.cache.vivo.t = Date.now();
    try {
      const r = await this.fetch(this.vigia + '/avisos/vivo', { signal: AbortSignal.timeout(10000) });
      if (r.ok) this.cache.vivo.d = await r.json();
    } catch (e) { /* con lo último */ }
    return this.cache.vivo.d || {};
  }

  /** `/avisos/directo-ciclo?sv=` (con la clave del ciclo): el VS en juego y la clave de Instagram/TikTok. Cada `cada` ms. */
  async ciclo(sv, cada = 15000) {
    const c = this.cache.ciclo.get(sv);
    if (c && Date.now() - c.t < cada) return c.d;
    const x = { t: Date.now(), d: c ? c.d : null };
    this.cache.ciclo.set(sv, x);
    try {
      const r = await this.fetch(this.vigia + '/avisos/directo-ciclo?sv=' + encodeURIComponent(sv),
        { headers: { 'x-lg-ciclo': this.clave }, signal: AbortSignal.timeout(10000) });
      if (r.ok) x.d = await r.json();
      else if (r.status === 404) this.decirUnaVez('404', '⚠️ directo: el Worker no tiene /avisos/directo-ciclo (¿sin desplegar?)');
    } catch (e) { /* con lo último */ }
    return x.d;
  }

  /** Un paquete de la llamada que se graba en `gid` (lo llama `escuchar()` de index.js). */
  paquete(gid, id, p, musica) {
    if (this.tx && this.tx.g === gid && this.tx.tx) this.tx.tx.paquete(id, p, musica);
  }

  /** La grabación de `gid` terminó o se pausó: el directo corta YA (nunca sin grabar). */
  termino(gid, razon) {
    if (this.tx && this.tx.g === gid) this.parar(razon).catch(() => {});
  }

  /** Cada vuelta del grabador (20 s). No se espera: no frena la grabación. */
  async vuelta(grabando) {
    if (this.ocupado) return;
    this.ocupado = true;
    try { await (this.tx ? this.seguir(grabando) : this.buscar(grabando)); } catch (e) {
      this.anotar('⚠️ directo:', tapar(String(e.message || e), secretosDe(this.E)).slice(0, 160));
    } finally { this.ocupado = false; }
  }

  /** Las grabaciones que graban de verdad ahora: `Map(guild -> {inicio})`. */
  static activas(grabando) {
    const m = new Map();
    for (const [gid, g] of grabando || []) {
      if (g && g.t0 !== undefined && !g.cerrando && !g.pausa) m.set(String(gid), { inicio: g.inicio ? g.inicio.getTime() : 0, g });
    }
    return m;
  }

  async buscar(grabando) {
    const hoy = diaET();
    const estado = this.leerEstado();
    if (tocaHoy(estado, hoy) === 'no') { this.decirUnaVez('no', `📺 directo: hoy no toca (hubo el ${estado.dia}; va día por medio)`); return; }
    const activas = Directo.activas(grabando);
    if (!activas.size) return;
    const tier1 = await this.tiers();
    const nuestros = [...activas.keys()].filter((g) => tier1.has(g));
    if (!nuestros.length) return;
    const v = await this.vivo();
    const vs = new Map();
    for (const g of nuestros) {
      const sv = tier1.get(g);
      if (sv) vs.set(sv, ((await this.ciclo(sv, 60000)) || {}).vs || null);
    }
    const e = elegir({ hoy, estado, tier1, anuncios: v.anuncios, anotados: v.anotados, activas, vsDe: (sv) => vs.get(sv) });
    if (!e) return;
    await this.arrancar(Object.assign(e, { guild: activas.get(e.g).g.guild }), hoy);
  }

  async imagenDe(vs, e) {
    fs.mkdirSync(this.trabajo, { recursive: true });
    if (vs && /^https:\/\//.test(String(vs.url || ''))) {
      try {
        const r = await this.fetch(vs.url, { signal: AbortSignal.timeout(15000) });
        if (r.ok) {
          const ent = path.join(this.trabajo, 'vs-' + Date.now());
          fs.writeFileSync(ent, Buffer.from(await r.arrayBuffer()));
          try { return await prepararImagen(ent, this.trabajo); } finally { fs.rmSync(ent, { force: true }); }
        }
      } catch (x) { this.anotar('⚠️ directo: la imagen del VS no bajó:', String(x.message || x).slice(0, 80)); }
    }
    return placa({ arriba: vs && vs.titulo ? 'EN VIVO · ' + (vs.ronda || 'AHORA') : 'EN VIVO',
      titulo: vs && vs.titulo ? vs.titulo : e.nombre, abajo: (vs && vs.titulo ? e.nombre + ' · ' : '') + (e.guildNombre || e.sv) }, this.trabajo, this.E);
  }

  /** Arranca el directo de `e` (de `elegir()`), y anota el día. */
  async arrancar(e, hoy = diaET()) {
    const d = await this.ciclo(e.sv, 0);
    const extra = (d && d.extra) || null;
    // 📺 las que Dlx apagó en el Dashboard (`no`, de `directoCiclo()`)
    const no = (d && Array.isArray(d.no) && d.no) || [], dests = destinos(this.E, extra, this.prueba).filter((x) => !no.includes(x.pl));
    if (!dests.length) { this.decirUnaVez('sin', '📺 directo: no hay ninguna clave cargada (KICK_/YOUTUBE_/TWITCH_): no transmite'); return; }
    if (this.prueba) fs.mkdirSync(this.prueba, { recursive: true });
    e.guildNombre = e.guildNombre || (e.guild && e.guild.name) || e.sv;
    const vs = (d && d.vs) || null;
    const imagen = await this.imagenDe(vs, e);
    const tx = new Transmision({ dests, imagen, secretos: secretosDe(this.E, extra), fps: this.fps, kbps: this.kbps, anotar: this.anotar });
    const viejo = this.tx;
    this.tx = { tx, g: e.g, sv: e.sv, ev: e.ev, nombre: e.nombre, guildNombre: e.guildNombre, vs: vs ? vs.id + '|' + vs.url : '',
      firmaExtra: extra ? extra.pl + '|' + extra.url + '|' + extra.clave : '', reintentos: viejo && viejo.ev === e.ev ? viejo.reintentos : 0,
      desde: Date.now() };
    tx.arrancar();
    tx.alTerminar((f) => {
      if (this.tx && this.tx.tx === tx && !tx.parado) {
        this.anotar(`⚠️ directo: ffmpeg se cortó (código ${f.code}): ${tx.errores().slice(-200)}`);
        this.tx.caido = true;
      }
    });
    if (!viejo) this.guardarEstado({ dia: hoy, ev: e.ev, g: e.g, sv: e.sv, t: Date.now() });
    const pls = dests.map((x) => x.pl + (x.vertical ? ' (vertical)' : '')).join(', ');
    this.anotar(`📺 directo: ${e.nombre} de ${e.guildNombre} → ${pls}${this.prueba ? ' (prueba, a archivos)' : ''}`);
    if (!viejo) this.avisar(`📺 **En vivo**: ${e.nombre} · ${e.guildNombre} → ${pls}${this.prueba ? ' (prueba: a archivos, no sale a ningún lado)' : ''}`).catch(() => {});
  }

  /** Con el directo andando: ¿sigue la grabación?, ¿cambió la batalla?, ¿cambió la clave de Instagram/TikTok?, ¿se cayó? */
  async seguir(grabando) {
    const x = this.tx;
    const g = (grabando && grabando.get(x.g)) || null;
    if (!g || g.cerrando || g.pausa) { await this.parar(!g || g.cerrando ? 'terminó la grabación' : 'la grabación está en pausa'); return; }
    const ahora = Date.now();
    if (g.vacia && ahora - g.vacia > FIN_S * 1000) { await this.parar('la llamada se vació'); return; }
    if (g.sinEvento && ahora - g.sinEvento > FIN_S * 1000) { await this.parar('terminó el evento'); return; }
    if (x.tx.atascado * TICK_MS > 20000) x.caido = true;
    const d = await this.ciclo(x.sv, 15000);
    const extra = (d && d.extra) || null;
    const firma = extra ? extra.pl + '|' + extra.url + '|' + extra.clave : '';
    if (x.caido || firma !== x.firmaExtra) {
      if (x.caido && ++x.reintentos > REINTENTOS) {
        await this.parar(`ffmpeg se cayó ${REINTENTOS} veces`);
        return;
      }
      this.anotar(`📺 directo: ${x.caido ? 'vuelvo a arrancar ffmpeg' : 'cambió la clave de Instagram/TikTok: la sumo'} (${x.nombre})`);
      // (`parar()` marca `parado` antes de cerrar: así el aviso de «se cortó» de arriba no salta)
      await x.tx.parar();
      // (si no vuelve a arrancar —sacaron las claves, o falló—, no queda colgado uno ya cortado: la vuelta siguiente busca)
      try { await this.arrancar({ g: x.g, sv: x.sv, ev: x.ev, nombre: x.nombre, guildNombre: x.guildNombre }); } finally {
        if (this.tx === x) this.tx = null;
      }
      return;
    }
    // 🖼️ la batalla cambió (o llegó su imagen): la imagen nueva desde el próximo cuadro
    const vs = (d && d.vs) || null;
    const k = vs ? vs.id + '|' + vs.url : '';
    if (vs && k !== x.vs && Number(vs.t) >= x.desde - 60 * MIN) {
      x.vs = k;
      const img = await this.imagenDe(vs, { nombre: x.nombre, guildNombre: x.guildNombre, sv: x.sv });
      if (this.tx === x) x.tx.imagen(img);
    }
  }

  /** Corta el directo. */
  async parar(razon) {
    const x = this.tx;
    if (!x) return;
    this.tx = null;
    const f = await x.tx.parar();
    const b = f && f.bench;
    const min = (Date.now() - x.desde) / 60000;
    const cpu = b && f.pared ? ` · ffmpeg ${(100 * (b.utime + b.stime) / f.pared).toFixed(1)} % de un núcleo` : '';
    this.anotar(`⏹️ directo: ${x.nombre} cortado (${razon}) a los ${min.toFixed(0)} min${cpu}`);
    this.avisar(`⏹️ Terminó el directo de ${x.nombre} (${razon}, ${Math.round(min)} min).`).catch(() => {});
  }

  /** Para el 📊 de cada 5 min. */
  resumen() {
    if (!this.tx) return '';
    const t = this.tx.tx;
    return `📺 en vivo ${this.tx.sv} ${Math.round((Date.now() - this.tx.desde) / 60000)} min` + (t.sinLugar ? ` (${t.sinLugar} paquetes sin canal)` : '');
  }
}
