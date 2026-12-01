// 📺 La prueba del directo (directo.js), sin red y sin transmitir a ningún lado: todo sale a archivos .flv.
//
//     node directo_prueba.js               lo puro + un directo de 10 s a archivos (voces sintéticas y dos imágenes),
//                                          revisado con ffprobe + el que decide, de punta a punta, con un Worker de mentira
//     node directo_prueba.js --medir=600   cuánto gasta ffmpeg: N segundos de entrada sintética a 480p / 3 cuadros
//     node directo_prueba.js --medir=600 --vertical   lo mismo con la copia vertical (Instagram/TikTok)
//     … --imagenes=a.jpg,b.jpg             con imágenes de verdad (un VS) en vez de colores lisos: el cuadro clave pesa más
//
// Pide ffmpeg y ffprobe en el PATH (los mismos que la mezcla).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  destinos, teeSpec, tapar, tocaHoy, diaET, diasEntre, elegir, argsFfmpeg, Transmision, Directo, placa, prepararImagen,
  fuente, VOCES, MUSICA,
} from './directo.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 600) : '')); }
};
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').split('=')[1];
const MEDIR = Number(arg('medir')) || 0;
const VERT = process.argv.includes('--vertical');
const IMGS = (arg('imagenes') || '').split(',').filter(Boolean);
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'directo-prueba-'));
const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { cwd: DIR });
const probe = (f) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', f]).toString());

// ── lo sintético: voces y música en paquetes Opus de 20 ms, y dos imágenes ──
/** Los paquetes de un Ogg Opus (sin las dos cabeceras). */
function paquetesOgg(buf) {
  const out = [];
  let i = 0, cur = [];
  while (i + 27 <= buf.length && buf.toString('latin1', i, i + 4) === 'OggS') {
    const n = buf[i + 26];
    let o = i + 27 + n;
    for (let s = 0; s < n; s++) {
      const l = buf[i + 27 + s];
      cur.push(buf.subarray(o, o + l));
      o += l;
      if (l < 255) { out.push(Buffer.concat(cur)); cur = []; }
    }
    i = o;
  }
  return out.slice(2);
}
function sintetico(nombre, fuenteLavfi, seg) {
  ff(['-f', 'lavfi', '-i', fuenteLavfi + ':d=' + seg, '-ac', '2', '-ar', '48000', '-c:a', 'libopus', '-b:a', '48k', '-frame_duration', '20', nombre]);
  return paquetesOgg(fs.readFileSync(path.join(DIR, nombre)));
}
const color = (c, nombre) => { ff(['-f', 'lavfi', '-i', `color=c=${c}:s=1280x720:d=1`, '-frames:v', '1', nombre]); return path.join(DIR, nombre); };
/** El color medio de un cuadro de un video, a los `t` segundos: [r, g, b]. */
const colorEn = (f, t) => [...execFileSync('ffmpeg', ['-v', 'error', '-ss', String(t), '-i', f, '-frames:v', '1', '-vf', 'scale=1:1', '-f', 'rawvideo',
  '-pix_fmt', 'rgb24', '-'])];
/** Lo que dice volumedetect de un archivo (en stderr). */
function volumenStderr(f) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  return String(r.stderr || '');
}

/** Manda paquetes en tiempo real: `fuentes` = [{id, ps, desde, hasta (s), musica}], durante `seg`. */
async function alimentar(tx, fuentes, seg, alSegundo = () => {}) {
  const t0 = Date.now();
  const enviados = fuentes.map(() => 0);
  let ultimoSeg = -1;
  while (Date.now() - t0 < seg * 1000) {
    const t = (Date.now() - t0) / 1000;
    fuentes.forEach((f, i) => {
      if (t < f.desde || t >= f.hasta) return;
      const deben = Math.floor((t - f.desde) * 50);
      while (enviados[i] < deben && enviados[i] < f.ps.length) tx.paquete(f.id, f.ps[enviados[i]++], !!f.musica);
    });
    if (Math.floor(t) !== ultimoSeg) { ultimoSeg = Math.floor(t); alSegundo(ultimoSeg); }
    await esperar(10);
  }
}

// ── 📊 --medir: cuánto gasta ffmpeg ──
if (MEDIR) {
  console.log(`📊 midiendo ${MEDIR} s de directo a 480p / 3 cuadros${VERT ? ' + la copia vertical' : ''} (2 voces que se turnan + música)…`);
  const v1 = sintetico('v1.ogg', 'sine=f=300', MEDIR + 2), v2 = sintetico('v2.ogg', 'sine=f=520', MEDIR + 2), mu = sintetico('mu.ogg', 'sine=f=110', MEDIR + 2);
  color('red', 'roja.jpg');
  color('blue', 'azul.jpg');
  const [ia, ib] = IMGS.length >= 2 ? IMGS.map((f) => path.resolve(f)) : [path.join(DIR, 'roja.jpg'), path.join(DIR, 'azul.jpg')];
  const roja = await prepararImagen(ia, DIR), azul = await prepararImagen(ib, DIR);
  const img = roja;
  if (IMGS.length) console.log('  con imágenes de verdad: ' + IMGS.map((f) => path.basename(f)).join(', '));
  const dests = [{ pl: 'kick', url: path.join(DIR, 'kick.flv').replace(/\\/g, '/') }, { pl: 'youtube', url: path.join(DIR, 'yt.flv').replace(/\\/g, '/') },
    { pl: 'twitch', url: path.join(DIR, 'tw.flv').replace(/\\/g, '/') }];
  if (VERT) dests.push({ pl: 'instagram', url: path.join(DIR, 'ig.flv').replace(/\\/g, '/'), vertical: true });
  const tx = new Transmision({ dests, imagen: img }).arrancar();
  const cpu0 = process.cpuUsage();
  const t0 = Date.now();
  // las voces se turnan cada 30 s (como en una batalla); la imagen cambia cada minuto
  const fuentes = [];
  for (let s = 0; s < MEDIR; s += 60) {
    fuentes.push({ id: 'a', ps: v1.slice(s * 50, (s + 30) * 50), desde: s, hasta: s + 30 });
    fuentes.push({ id: 'b', ps: v2.slice((s + 30) * 50, (s + 60) * 50), desde: s + 30, hasta: s + 60 });
  }
  fuentes.push({ id: 'm', ps: mu, desde: 0, hasta: MEDIR, musica: true });
  await alimentar(tx, fuentes, MEDIR, (s) => { if (s && s % 60 === 0) tx.imagen((s / 60) % 2 ? azul : roja); if (s && s % 120 === 0) console.log(`  … ${s} s`); });
  const node = process.cpuUsage(cpu0);
  const f = await tx.parar();
  const b = f && f.bench;
  const real = (Date.now() - t0) / 1000;
  if (!b) { console.log('🔴 ffmpeg no dijo cuánto gastó:', tx.errores()); process.exit(1); }
  const pct = 100 * (b.utime + b.stime) / f.pared;
  console.log(`\n  ffmpeg: ${(b.utime + b.stime).toFixed(1)} s de CPU en ${f.pared.toFixed(0)} s = ${pct.toFixed(2)} % de un núcleo`
    + ` (usuario ${b.utime.toFixed(1)} s, sistema ${b.stime.toFixed(1)} s)`);
  console.log(`  node (los caños y el reloj): ${((node.user + node.system) / 1e6).toFixed(1)} s en ${real.toFixed(0)} s = ${(100 * (node.user + node.system) / 1e6 / real).toFixed(2)} % de un núcleo`);
  for (const d of dests) {
    const p = probe(d.url);
    console.log(`  ${d.pl}: ${Number(p.format.duration).toFixed(0)} s · ${(Number(p.format.size) / 1e6).toFixed(1)} MB · ${(Number(p.format.bit_rate) / 1000).toFixed(0)} kbps`);
  }
  console.log(`  ${os.cpus()[0].model} · ${os.cpus().length} hilos · ffmpeg ${execFileSync('ffmpeg', ['-version']).toString().split('\n')[0].split(' ')[2]}`);
  fs.rmSync(DIR, { recursive: true, force: true });
  process.exit(0);
}

// ── lo puro ──
console.log('📺 lo puro');
{
  const E0 = { YOUTUBE_STREAM_KEY: 'yt-123', KICK_STREAM_KEY: 'sk_kick' };
  const d0 = destinos(E0);
  ok(d0.length === 1 && d0[0].pl === 'youtube' && d0[0].url === 'rtmp://a.rtmp.youtube.com/live2/yt-123',
    'una clave sin su dirección no va (Kick pide las dos); YouTube va a su servidor de siempre', JSON.stringify(d0));
  const E1 = { KICK_STREAM_URL: 'rtmps://x.global-contribute.live-video.net/app/', KICK_STREAM_KEY: 'sk_kick', TWITCH_STREAM_KEY: 'live_1' };
  const d1 = destinos(E1, { pl: 'tiktok', url: 'rtmp://push.tiktok.com/live/', clave: 'stream-9?expire=1&sign=a' });
  ok(d1.map((d) => d.pl).join() === 'kick,twitch,tiktok' && d1[0].url === 'rtmps://x.global-contribute.live-video.net/app/sk_kick'
    && d1[2].vertical === true && d1[2].url === 'rtmp://push.tiktok.com/live/stream-9?expire=1&sign=a' && !d1[0].vertical,
  'Kick con su dirección, Twitch, y la de TikTok del día en vertical', JSON.stringify(d1));
  ok(destinos(Object.assign({ DIRECTO_VERTICAL: '0' }, E1), { pl: 'instagram', url: 'rtmps://live-upload.instagram.com:443/rtmp/', clave: 'IG1?s=1' })[2].vertical === false
    && destinos({}, { pl: 'otra', url: 'rtmp://x/y', clave: 'abcdef' }).length === 0, 'DIRECTO_VERTICAL=0 la manda horizontal; una plataforma rara no va');
  const dp = destinos(E1, null, 'C:\\tmp\\p');
  ok(dp.length === 2 && dp.every((d) => d.archivo && /^C:\/tmp\/p\/(kick|twitch)\.flv$/.test(d.url)) && destinos({}, null, '/tmp/p')[0].url === '/tmp/p/prueba.flv',
    'DIRECTO_PRUEBA: un .flv por plataforma (o uno solo sin claves), nunca RTMP', JSON.stringify(dp));
  const t = teeSpec([{ url: 'rtmp://a/b|c[d]' }, { url: 'rtmp://x/y', vertical: true }]);
  ok(t === "[f=flv:onfail=ignore:flvflags=no_duration_filesize:select=\\'v:0,a:0\\']rtmp://a/b\\|c\\[d\\]|[f=flv:onfail=ignore:flvflags=no_duration_filesize:select=\\'v:1,a:1\\']rtmp://x/y",
    'el tee: cada destino con onfail=ignore, el vertical con sus streams, y los caracteres del tee escapados', t);
  ok(tapar('Output #0 to rtmp://a/live2/yt-123: I/O error yt-123', ['yt-123', '', null]) === 'Output #0 to rtmp://a/live2/***: I/O error ***',
    'tapar: la clave no sale nunca en lo que dice ffmpeg');
  const a = argsFfmpeg({ dests: d1, vertical: true });
  const fc = a[a.indexOf('-filter_complex') + 1];
  ok(a.filter((x) => /^pipe:\d+$/.test(x)).join() === [...Array(VOCES + MUSICA + 1).keys()].map((i) => 'pipe:' + (3 + i)).join()
    && /amix=inputs=6:duration=longest:normalize=0/.test(fc) && /asplit=2/.test(fc) && /split=2/.test(fc) && /pad=480:854/.test(fc)
    && a.includes('-tune:v:1') && a.includes('+global_header') && a[a.indexOf('-g:v:0') + 1] === '6' && a.at(-2) === 'tee',
  'ffmpeg: 6 canales + la imagen por caños, una mezcla, cuadro clave cada 2 s, y la copia vertical con su propio codificador');
  ok(!argsFfmpeg({ dests: d0 }).includes('[v1]'), 'sin vertical, una sola codificación');
}
{
  const hoy = diaET();
  ok(diasEntre('2026-11-30', '2026-12-01') === 1 && diasEntre('2026-12-31', '2027-01-02') === 2 && diasEntre('2026-03-07', '2026-03-09') === 2,
    'los días entre dos fechas (también con el cambio de hora y de año)');
  ok(tocaHoy(null, hoy) === 'libre' && tocaHoy({ dia: hoy, ev: 'x' }, hoy) === 'mismo' && tocaHoy({ dia: '2026-12-01' }, '2026-12-02') === 'no'
    && tocaHoy({ dia: '2026-12-01' }, '2026-12-03') === 'libre', 'día por medio: hoy sí, mañana no, pasado sí');
  const ahora = Date.now();
  const tier1 = new Map([['111111', 'FFA'], ['222222', 'DRA']]);
  const activas = new Map([['111111', { inicio: ahora - 20 * 60000 }], ['222222', { inicio: ahora - 20 * 60000 }], ['333333', { inicio: ahora }]]);
  const anuncios = [
    { id: 'a1', sv: 'FFA', n: 'DESGRACIAS', ini: ahora },
    { id: 'a2', sv: 'DRA', n: 'DRA CUP', ini: ahora - 60000 },
    { id: 'a3', sv: 'SR', n: 'TIER 2', ini: ahora - 120000 },
  ];
  const anotados = { a1: [1, 2, 3, 4], a2: [1], a3: [1, 2, 3] };
  const vs = { FFA: { t: ahora + 1000 }, DRA: { t: ahora + 1000 }, SR: { t: ahora } };
  const base = { hoy, estado: null, tier1, anuncios, anotados, activas, vsDe: (sv) => vs[sv] || null };
  const e = elegir(base);
  ok(e && e.ev === 'a1' && e.g === '111111' && e.inscritos === 4, 'el de FFA: el de DRA tiene un anotado y el de SR no es Tier 1', JSON.stringify(e));
  ok(elegir(Object.assign({}, base, { anotados: { a1: [1, 2], a2: [1, 2] } })).ev === 'a2', 'con dos que cumplen, el que arranca primero');
  ok(elegir(Object.assign({}, base, { vsDe: (sv) => (sv === 'FFA' ? { t: ahora - 31 * 60000 } : null) })) === null,
    'sin batallas arrancadas no hay directo: un VS de antes del evento no cuenta');
  ok(elegir(Object.assign({}, base, { activas: new Map([['222222', { inicio: 0 }]]) })) === null, 'sin grabar, no hay directo (aunque cumpla lo demás)');
  ok(elegir(Object.assign({}, base, { anuncios: [Object.assign({}, anuncios[0], { ini: ahora - 2 * 86400000 })] })) === null
    && elegir(Object.assign({}, base, { anuncios: [Object.assign({}, anuncios[0], { cx: 1 })] })) === null, 'uno de otro día o cancelado, no');
  ok(elegir(Object.assign({}, base, { estado: { dia: hoy, ev: 'a1' } })).ev === 'a1' && elegir(Object.assign({}, base, { estado: { dia: hoy, ev: 'zz' } })) === null,
    'hoy ya hubo uno: sólo ése puede seguir');
  const ayer = diaET(ahora - 86400000);
  ok(elegir(Object.assign({}, base, { estado: { dia: ayer, ev: 'a0' } })) === null, 'ayer hubo: hoy no');
}

// ── un directo de verdad, a archivos ──
console.log('\n📺 un directo de 10 s, a archivos');
const CLAVE = 'CLAVEFALSA77';
const sal = path.join(DIR, 'sale-' + CLAVE);
fs.mkdirSync(sal);
const v1 = sintetico('v1.ogg', 'sine=f=300', 6), v2 = sintetico('v2.ogg', 'sine=f=520', 7), mu = sintetico('mu.ogg', 'sine=f=110', 11);
ok(v1.length >= 290 && v1.every((p) => p.length > 2), 'las voces sintéticas: paquetes Opus de 20 ms', v1.length);
const roja = await prepararImagen(color('red', 'roja.jpg'), DIR);
const azul = await prepararImagen(color('blue', 'azul.png'), DIR);
ok(roja[0] === 0xff && roja[1] === 0xd8 && azul[0] === 0xff, 'las imágenes (JPEG y PNG) salen como JPEG de 854×480');
const pl = await placa({ titulo: 'DESGRACIAS EN TOKYO VOL 40 🔥 «100%» \\ \'x\'', abajo: 'Freestyle For All' }, path.join(DIR, 'placa'));
fs.writeFileSync(path.join(DIR, 'placa.jpg'), pl);
const pp = probe(path.join(DIR, 'placa.jpg'));
ok(pp.streams[0].width === 854 && pp.streams[0].height === 480, 'la placa del evento, con un nombre con emojis, % y comillas'
  + (fuente() ? '' : ' (sin fuente en esta PC: sale sin texto)'));
const dests = [{ pl: 'kick', url: path.join(sal, 'kick.flv').replace(/\\/g, '/') }, { pl: 'youtube', url: path.join(sal, 'youtube.flv').replace(/\\/g, '/') },
  { pl: 'tiktok', url: path.join(sal, 'tiktok.flv').replace(/\\/g, '/'), vertical: true }];
const tx = new Transmision({ dests, imagen: roja, secretos: [CLAVE] }).arrancar();
await alimentar(tx, [{ id: 'ana', ps: v1, desde: 0, hasta: 5 }, { id: 'bea', ps: v2, desde: 3, hasta: 9 }, { id: 'beat', ps: mu, desde: 0, hasta: 10, musica: true }],
  10, (s) => { if (s === 5) tx.imagen(azul); });
const fin = await tx.parar();
ok(fin && fin.code === 0, 'ffmpeg termina bien al cerrar los caños', tx.errores());
ok(fin && fin.bench && fin.bench.utime > 0 && fin.pared > 9, 'y dice cuánto gastó (-benchmark)', JSON.stringify(fin));
ok(fin && fin.pared - fin.bench.rtime < 2.5, `abre los caños rápido: ${fin ? (fin.pared - fin.bench.rtime).toFixed(1) : '?'} s antes de empezar a codificar`, JSON.stringify(fin));
ok(!tx.errores().includes(CLAVE) && tx.err.includes(CLAVE), 'lo que dice ffmpeg trae la dirección, y errores() la tapa');
ok(tx.sinLugar === 0 && tx.canales.filter((c) => c.dueno).length === 3, 'cada voz y la música, en su canal', tx.sinLugar);
for (const d of dests) {
  let p = null;
  try { p = probe(d.url); } catch (e) { p = null; }
  const v = p && p.streams.find((s) => s.codec_type === 'video');
  const au = p && p.streams.find((s) => s.codec_type === 'audio');
  const dur = p ? Number(p.format.duration) : 0;
  ok(p && dur > 8 && dur < 12.5 && v && v.codec_name === 'h264' && au && au.codec_name === 'aac' && Number(au.sample_rate) === 48000 && au.channels === 2
    && (d.vertical ? v.width === 480 && v.height === 854 : v.width === 854 && v.height === 480),
  `${d.pl}: ${dur.toFixed(1)} s, H.264 ${v ? v.width + '×' + v.height : '?'} + AAC 48 kHz estéreo`, p ? JSON.stringify(p.format).slice(0, 200) : 'no se escribió');
}
const c2 = colorEn(dests[0].url, 2), c8 = colorEn(dests[0].url, 8.5);
ok(c2[0] > 150 && c2[2] < 90 && c8[2] > 150 && c8[0] < 90, 'la imagen cambia en vivo: roja a los 2 s, azul a los 8 s', JSON.stringify([c2, c8]));
const cv = colorEn(dests[2].url, 8.5);
ok(cv[2] > 60 && cv[0] < 60, 'y la vertical también (con sus bandas)', JSON.stringify(cv));
const vol = volumenStderr(dests[1].url);
const media = Number((vol.match(/mean_volume: (-?[\d.]+) dB/) || [])[1]);
ok(media > -40 && media < -3, `el audio suena (volumen medio ${media} dB): las voces y la música, sumadas`, vol.slice(-300));

// ── el que decide, de punta a punta, con un Worker de mentira ──
console.log('\n📺 el que decide');
{
  const ahora = Date.now();
  const carpeta = path.join(DIR, 'grab');
  const prueba = path.join(DIR, 'dir-prueba');
  const azulPng = fs.readFileSync(path.join(DIR, 'azul.png'));
  let vsActual = { id: 'vs1', t: ahora + 1000, url: '', titulo: 'Ana vs Bea', ronda: 'Cuartos', ev: 'DESGRACIAS' };
  let extra = null;
  const pedidos = [];
  const fetchFalso = async (u, op) => {
    const s = String(u);
    pedidos.push([s, op && op.headers && op.headers['x-lg-ciclo']]);
    if (s.endsWith('/avisos/vivo')) return new Response(JSON.stringify({ anuncios: [{ id: 'a1', sv: 'FFA', n: 'DESGRACIAS VOL 40', ini: ahora }], anotados: { a1: [1, 2, 3] } }));
    if (s.includes('/avisos/directo-ciclo?sv=FFA')) return new Response(JSON.stringify({ ok: true, vs: vsActual, extra }));
    if (s === 'https://pub-x.r2.dev/vs/ffa-ab.png') return new Response(azulPng);
    return new Response('{}', { status: 404 });
  };
  const avisos = [];
  const mk = () => new Directo({ env: { DIRECTO: '1', DIRECTO_PRUEBA: prueba, YOUTUBE_STREAM_KEY: 'clave-yt', DIRECTO_EN: '111111', DIRECTO_SV: 'FFA' },
    vigia: 'https://vigia', clave: 'k-ciclo', carpeta, anotar: () => {}, avisar: async (t) => { avisos.push(t); }, fetch: fetchFalso });
  const g = { t0: 0, inicio: new Date(ahora - 15 * 60000), cerrando: false, pausa: null, vacia: null, sinEvento: null, guild: { name: 'Freestyle For All' } };
  const grabando = new Map([['111111', g]]);
  const d = mk();
  await d.vuelta(grabando);
  ok(d.tx && d.tx.ev === 'a1' && d.tx.tx.vivo, 'arranca el directo del evento de un Tier 1 que se graba, con batallas y anotados');
  ok(JSON.parse(fs.readFileSync(path.join(carpeta, 'directo.json'), 'utf8')).dia === diaET() && avisos.length === 1 && /En vivo/.test(avisos[0])
    && !avisos[0].includes('clave-yt'), 'anota el día y lo avisa en Logs (sin la clave)', avisos[0]);
  ok(pedidos.some(([u, k]) => u.includes('directo-ciclo') && k === 'k-ciclo'), 'al Worker le pide con la clave del ciclo');
  for (let i = 0; i < 150; i++) { d.paquete('111111', 'ana', v1[i], false); d.paquete('999', 'otro', v1[i], false); if (i % 10 === 0) await esperar(200); }
  // la batalla cambia y llega su imagen
  vsActual = { id: 'vs2', t: Date.now(), url: 'https://pub-x.r2.dev/vs/ffa-ab.png', titulo: 'Ana vs Cami', ronda: 'Semis', ev: 'DESGRACIAS' };
  d.cache.ciclo.clear();
  await d.vuelta(grabando);
  ok(d.tx && d.tx.vs === 'vs2|https://pub-x.r2.dev/vs/ffa-ab.png', 'la batalla cambió: baja la imagen del VS y la pone');
  // Dlx pega la clave de TikTok: se suma (vuelve a arrancar con el vertical)
  extra = { pl: 'tiktok', url: 'rtmp://push.tiktok.com/live', clave: 'tt-123' };
  d.cache.ciclo.clear();
  const antes = d.tx.tx;
  await d.vuelta(grabando);
  ok(d.tx && d.tx.tx !== antes && d.tx.tx.dests.some((x) => x.pl === 'tiktok' && x.vertical) && antes.fin, 'la clave de TikTok del día se suma al directo, en vertical');
  await esperar(2500);
  g.vacia = Date.now() - 200000;
  await d.vuelta(grabando);
  ok(!d.tx && avisos.length === 2 && /Terminó/.test(avisos[1]), 'la llamada vacía hace más de 2 min: corta y lo avisa', avisos.join(' | '));
  const yt = path.join(prueba, 'youtube.flv'), tt = path.join(prueba, 'tiktok-vertical.flv');
  ok(fs.existsSync(yt) && Number(probe(yt).format.duration) > 1 && fs.existsSync(tt), 'lo transmitido quedó en los archivos de prueba (YouTube y el vertical de TikTok)');
  // otra vuelta el mismo día: el mismo evento puede volver; otro no
  g.vacia = null;
  const d2 = mk();
  await d2.vuelta(grabando);
  ok(d2.tx && d2.tx.ev === 'a1', 'el mismo día, el mismo evento puede volver (se cortó y siguió)');
  await d2.parar('fin de la prueba');
  // el grabador se pausa: no hay directo
  g.pausa = { razon: 'me sacaron' };
  const d3 = mk();
  await d3.vuelta(grabando);
  ok(!d3.tx, 'con la grabación en pausa, no arranca');
  g.pausa = null;
  // mañana no toca
  fs.writeFileSync(path.join(carpeta, 'directo.json'), JSON.stringify({ dia: diaET(Date.now() - 86400000), ev: 'a0' }));
  const d4 = mk();
  await d4.vuelta(grabando);
  ok(!d4.tx, 'si ayer hubo directo, hoy no (día por medio)');
  // sin ninguna clave, no transmite
  fs.rmSync(path.join(carpeta, 'directo.json'));
  const d5 = new Directo({ env: { DIRECTO: '1', DIRECTO_EN: '111111', DIRECTO_SV: 'FFA' }, vigia: 'https://vigia', clave: 'k', carpeta, anotar: () => {}, fetch: fetchFalso });
  extra = null;
  await d5.vuelta(grabando);
  ok(!d5.tx && !fs.existsSync(path.join(carpeta, 'directo.json')), 'sin ninguna clave cargada no arranca ni gasta el día');
}

fs.rmSync(DIR, { recursive: true, force: true });
console.log('\n  ' + (fallas ? '🔴 ' + fallas + ' mal' : 'todo bien') + ' (' + bien + ' bien)');
process.exit(fallas ? 1 : 0);
