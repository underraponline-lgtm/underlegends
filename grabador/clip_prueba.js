// 🧪 EL AUDIO DE CADA BATALLA, DE SUS PISTAS (clip.js, 06/12/2026), con pistas sintéticas y ffmpeg de verdad.
//
//     node clip_prueba.js             las pruebas (también las corre `npm run prueba`)
//     node clip_prueba.js --medir     además, cuánta CPU gasta: una batalla de 600 s con 4 pistas
//
// Una batalla de mentira con las pistas como las escribe `PistaOpus` (un .ogg por cuenta, rellenado con silencio):
//   · «ana» y «bea» rapean turnándose (voz de las frases de voz/*.ogg); el micrófono de «bea» queda ABIERTO con ruido rosa a
//     −45 dB toda la batalla
//   · «host» habla al principio y entre turnos; «eva», del público, tiene el micrófono abierto con un tono de 3 kHz
//   · «bot» pone un beat de voz/beats; un pitido de 20 ms en la pista de «ana», en un segundo conocido, mide el corte
// Y la misma batalla como hasta hoy: `mezclar()` de todas + `cortar()`.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { PistaOpus } from './ogg.js';
import { mezclar, cortar, ganancia, sonoridad, medirTramo, sonoridadDe, duracion } from './mezcla.js';
import { Habla, guion, vozEnergia } from './batallas.js';
import * as C from './clip.js';

const AQUI = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-prueba-'));
let mal = 0;
const ok = (cond, que) => { console.log((cond ? '  ✅ ' : '  ❌ ') + que); if (!cond) mal++; };
const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { maxBuffer: 1 << 28 });

/** Los paquetes Opus de un .ogg (sin OpusHead ni OpusTags). */
function paquetesDe(ruta) {
  const b = fs.readFileSync(ruta);
  const out = [];
  let i = 0, partido = [];
  while (i < b.length) {
    const n = b[i + 26];
    const lazos = b.subarray(i + 27, i + 27 + n);
    let p = i + 27 + n;
    for (const l of lazos) { partido.push(b.subarray(p, p + l)); p += l; if (l < 255) { out.push(Buffer.concat(partido)); partido = []; } }
    i = p;
  }
  return out.slice(2);
}
/** `seg` segundos de audio (un filtro de ffmpeg sobre `entradas`) en paquetes de 20 ms como los de Discord. */
function opus(nombre, entradas, filtro, seg) {
  const f = path.join(dir, nombre + '.ogg');
  ff([...entradas, '-filter_complex', filtro + `,atrim=0:${seg},aformat=sample_rates=48000:channel_layouts=stereo[o]`, '-map', '[o]',
    '-c:a', 'libopus', '-b:a', '64k', '-frame_duration', '20', f]);
  return paquetesDe(f).slice(1);
}
// la «voz»: las frases de la prueba de micro, una detrás de otra (y otra vez), con su ganancia
const FRASES = ['hola', 'bajo', 'corta', 'noteoigo', 'satura', 'telefono', 'escucha', 'otravez', 'deauno', 'bien'];
const ins = FRASES.flatMap((f) => ['-i', path.join(AQUI, 'voz', f + '.ogg')]);
const voz = (nombre, db, seg) => opus(nombre, ins, FRASES.map((_, i) => `[${i}:a]`).join('') + `concat=n=${FRASES.length}:v=0:a=1,aloop=loop=-1:size=2e6,volume=${db}dB`, seg);
const BEAT = path.join(AQUI, 'voz', 'beats', 'djbootrax-3000km.ogg');
// (desde los 15 s del archivo: antes tiene la intro y la cuenta «tres, dos, uno», que no son el beat)
const beat = (nombre, db, seg) => opus(nombre, ['-i', BEAT], `[0:a]atrim=15:32,asetpts=PTS-STARTPTS,aloop=loop=-1:size=2e6,volume=${db}dB`, seg);

/** Una pista como las de `PistaOpus` y su `Habla`: `tramos` = `[[segundo, paquetes]]`, rellena hasta `fin`. */
function pista(nombre, tramos, fin, habla) {
  // la cuenta es lo de antes de la variante («ana» de «ana-4_-8…»): el archivo lleva la variante para no pisarse
  const id = nombre.replace(/[-0-9_].*$/, '').replace(/(true|false|null).*$/, '');
  const p = new PistaOpus(path.join(dir, nombre + '-pista.ogg'), nombre.length * 7);
  for (const [t, ps] of tramos) ps.forEach((x, i) => { p.agregar(x, t * 1000 + i * 20); habla.agregar(id, t * 1000 + i * 20); });
  p.silencioHasta(fin * 1000);
  p.cerrar();
  return p.ruta;
}
/** RMS (dBFS) de un tramo de un audio, con un filtro opcional (p. ej. sólo 3 kHz). */
function rmsEn(ruta, a, z, filtro = 'anull') {
  const pcm = ff(['-ss', String(a), '-t', String(z - a), '-i', ruta, '-af', filtro, '-ac', '1', '-ar', '16000', '-f', 's16le', '-']);
  let s = 0;
  for (let i = 0; i + 1 < pcm.length; i += 2) { const x = pcm.readInt16LE(i) / 32768; s += x * x; }
  return 10 * Math.log10(s / Math.max(1, pcm.length / 2) + 1e-12);
}
/** El primer instante (s) después de `desde` con una muestra por arriba de −12 dBFS. */
function arranque(ruta, desde, hasta) {
  const pcm = ff(['-i', ruta, '-ac', '1', '-ar', '48000', '-f', 's16le', '-']);
  for (let i = Math.round(desde * 48000); i < Math.min(pcm.length / 2, hasta * 48000); i++) if (Math.abs(pcm.readInt16LE(2 * i)) > 8200) return i / 48000;
  return null;
}

/**
 * Una batalla de mentira entre `desde` y `hasta` (s de la grabación) en una grabación de `FIN` s. `vozDb`/`beatDb`: la
 * ganancia de la voz de los dos MCs y del beat. Devuelve todo lo que necesitan `clipDeBatalla()` y la mezcla de hoy.
 */
const FIN = 200, DESDE = 20, HASTA = 170;
// (el beat de prueba a −5 dB queda ~6,6 LU debajo de la voz a −4: adentro de la banda de 3 a 7, el caso de no tocar nada)
function batalla({ vozDb = -4, beatDb = -5, conBot = true, djDb = null, ruidoEva = true } = {}) {
  const habla = new Habla(), musica = new Habla();
  const k = `${vozDb}_${beatDb}_${conBot}_${djDb}`;
  const va = voz('va' + k, vozDb, 70), vb = voz('vb' + k, vozDb, 70), vh = voz('vh' + k, -6, 12);
  // un pitido de 200 ms bien fuerte (paquetes del medio: un paquete suelto de Opus decodifica casi en silencio)
  const pitido = opus('pitido', ['-f', 'lavfi', '-i', "aevalsrc='0.8*sin(2*PI*1000*t)':s=48000:d=1"], '[0:a]anull', 1).slice(20, 30);
  const r = {
    ana: pista('ana' + k, [[33, pitido], [40, va.slice(0, 1500)], [104, va.slice(1500, 3000)]], FIN, habla),
    // bea: el micrófono abierto, con ruido rosa a −45 dB toda la batalla, y su rap encima de 72 a 102 y de 136 a 166
    bea: pista('bea' + k, [[DESDE, opus('vbr' + k, ['-f', 'lavfi', '-i', `anoisesrc=c=pink:a=0.0056:d=${HASTA - DESDE}:r=48000`, '-i', path.join(dir, 'vb' + k + '.ogg')],
      `[1:a]atrim=0:30,adelay=52000|52000[x];[1:a]atrim=30:60,asetpts=PTS-STARTPTS,adelay=116000|116000[y];[0:a]aformat=channel_layouts=stereo[r];[r][x][y]amix=inputs=3:normalize=0:duration=first`, HASTA - DESDE)]], FIN, habla),
    host: pista('host' + k, [[22, vh.slice(0, 450)], [102.5, vh.slice(450, 500)], [134.5, vh.slice(500, 575)]], FIN, habla),
    eva: pista('eva' + k, ruidoEva ? [[0, opus('tono', ['-f', 'lavfi', '-i', 'sine=f=3000:d=200'], '[0:a]volume=-17dB', FIN - 1)]] : [], FIN, habla),
  };
  if (conBot) r.bot = pista('bot' + k, [[35, beat('beat' + k, beatDb, 133)]], FIN, musica);
  if (djDb != null) r.dj = pista('dj' + k, [[25, beat('dj' + k, djDb, 144)]], FIN, habla);
  // el bot es música: va a `musica` y no a `habla` (index.js `escuchar()`)
  if (conBot) { habla.t.delete('bot'); }
  const b = { desde: DESDE, hasta: HASTA, ids: ['ana', 'bea'], lados: [['ana'], ['bea']], nombres: ['Ana', 'Bea'],
    personas: [[{ n: 'Ana', id: 'ana' }], [{ n: 'Bea', id: 'bea' }]] };
  b.guion = guion(b, habla.t, musica.t);
  return { b, habla: habla.t, musica: musica.t, ruta: (id) => r[id], rutas: r };
}

console.log('⚔️🎚️ el audio de cada batalla, de sus pistas\n');
// ── la batalla de siempre: MCs, presentador, un micrófono abierto del público y el bot ──
const x = batalla();
const sal = path.join(dir, 'clip.ogg');
const t0 = process.cpuUsage(), r0 = Date.now();
const res = await C.clipDeBatalla({ b: x.b, habla: x.habla, musica: x.musica, ruta: x.ruta, nombreDe: (id) => id.toUpperCase(),
  candidatosHost: new Set(['host']), salida: sal });
const cpu = process.cpuUsage(t0);
// hoy: todas las pistas a la mezcla (con sus ganancias de mezcla.js) y el tramo cortado sin recodificar
const todas = ['ana', 'bea', 'host', 'eva', 'bot'].map((id) => x.rutas[id]);
const cada = [];
for (const [i, r] of todas.entries()) cada.push({ db: ganancia(await sonoridad(r), i === 4), musica: i === 4 });
const general = path.join(dir, 'general.ogg'), viejo = path.join(dir, 'viejo.ogg');
await mezclar(todas, general, cada);
await cortar(general, DESDE, HASTA, viejo);
ok(res.pistas.map((p) => p.id + ':' + p.rol).join(',') === 'ana:mc,bea:mc,host:host,bot:beat',
  `entran los MCs, el presentador y el bot; el público no (${res.pistas.map((p) => p.id + ':' + p.rol).join(',')})`);
// el tono de 3 kHz de «eva» (el público) adentro de los turnos: hoy sí, ahora no
const tonoV = rmsEn(viejo, 25, 80, 'bandpass=f=3000:width_type=h:w=60'), tonoN = rmsEn(sal, 25, 80, 'bandpass=f=3000:width_type=h:w=60');
ok(tonoV > -40 && tonoN < tonoV - 30, `el micrófono abierto del público ya no suena en la batalla: tono de 3 kHz ${tonoV.toFixed(1)} → ${tonoN.toFixed(1)} dBFS`);
// el presentador sí (habla de 22 a 31 s: del 2 al 11 del clip) y el beat también (35-40 s, antes del primer turno)
ok(rmsEn(sal, 3, 10) > -35, `el presentador está en el clip (${rmsEn(sal, 3, 10).toFixed(1)} dBFS a los 3-10 s)`);
ok(rmsEn(sal, 15.5, 19.5) > -40, `el beat está en el clip (${rmsEn(sal, 15.5, 19.5).toFixed(1)} dBFS a los 15,5-19,5 s, sólo beat)`);
// el corte: el pitido de «ana» (33 s de la grabación) contra donde suena en su pista sola
const pRef = arranque(x.rutas.ana, 32.5, 34.5) - DESDE, pV = arranque(viejo, 12, 14.5), pN = arranque(sal, 12, 14.5);
ok(pN != null && Math.abs(pN - pRef) < 0.02, `el clip arranca exacto en «desde»: el pitido cae ${((pN - pRef) * 1000).toFixed(1)} ms corrido `
  + `(hoy, cortado sin recodificar: ${pV == null ? '—' : ((pV - pRef) * 1000).toFixed(0) + ' ms'})`);
ok(Math.abs(duracion(sal) - (HASTA - DESDE)) < 0.05, `dura lo que la batalla (${duracion(sal).toFixed(3)} de ${HASTA - DESDE} s)`);
// los niveles: la voz y el beat como llegaron quedan adentro de la banda → el beat no se toca
const nv = res.niveles;
ok(nv.margen >= C.MARGEN_MIN && nv.margen <= C.MARGEN_MAX && nv.beat_db === 0 && nv.voces.ana.db === 0 && nv.voces.bea.db === 0,
  `voz ${nv.voz_lufs} LUFS en sus turnos y beat ${nv.beat_lufs} LUFS: ${nv.margen} LU arriba, adentro de ${C.MARGEN_MIN}–${C.MARGEN_MAX}: no se toca nada`);
// el beat a su volumen: un beat que llega a la par de la voz (lo normal con un bot al 100 %), medido en los dos clips como
// nivel_beat.py sobre las entregas del 06/12 (rap + beat contra sólo beat; en las entregas reales dio +8,4 dB de mediana)
{
  const y = batalla({ vozDb: -4, beatDb: -2, ruidoEva: false });
  const sN = path.join(dir, 'par.ogg'), gV = path.join(dir, 'par_general.ogg'), sV = path.join(dir, 'par_viejo.ogg');
  const r = await C.clipDeBatalla({ b: y.b, habla: y.habla, musica: y.musica, ruta: y.ruta, candidatosHost: new Set(['host']), salida: sN });
  const rs = ['ana', 'bea', 'host', 'bot'].map((id) => y.rutas[id]);
  const cs = [];
  for (const [i, ru] of rs.entries()) cs.push({ db: ganancia(await sonoridad(ru), i === 3), musica: i === 3 });
  await mezclar(rs, gV, cs);
  await cortar(gV, DESDE, HASTA, sV);
  const lufsClip = async (ru, a, z) => sonoridadDe((await medirTramo(ru, a, z - a)).k);
  const sobre = async (ru) => (await lufsClip(ru, 22, 48)) - (await lufsClip(ru, 15.5, 19.5));
  const oV = await sobre(sV), oN = await sobre(sN);
  // y el beat sale como llegó: el «sólo beat» del clip contra la pista del bot en el mismo tramo de la grabación
  const bClip = await lufsClip(sN, 15.5, 19.5), bPista = await lufsClip(y.rutas.bot, DESDE + 15.5, DESDE + 19.5);
  const bViejo = await lufsClip(sV, 15.5, 19.5);
  ok(oN < oV - 1 && r.niveles.beat_db === 0 && Math.abs(bClip - bPista) <= 0.5,
    `el beat a la par de la voz (${r.niveles.margen} LU) no se toca: sale a ${bClip.toFixed(1)} LUFS y llegó a ${bPista.toFixed(1)} `
    + `(hoy, ${bViejo.toFixed(1)}); rap + beat sobre beat solo ${oV.toFixed(1)} LU hoy → ${oN.toFixed(1)} LU`);
}
// 🔊 la voz por energía de «bea»: su micrófono transmite toda la batalla (ruido rosa) y rapea de 52 a 82 y de 116 a 146
const ve = res.energia.get('bea') || [];
const veS = ve.reduce((s, [a, z]) => s + z - a, 0), fuera = ve.filter(([a, z]) => z < 50 || (a > 84 && z < 114) || a > 148).reduce((s, [a, z]) => s + z - a, 0);
ok(x.b.guion.lados[1].abierto === true && veS > 40 && fuera < 2,
  `bea: por paquetes «habla» los 150 s (micrófono abierto); por energía, ${veS.toFixed(0)} s, ${fuera.toFixed(1)} fuera de sus dos turnos`);
ok(res.pistas.find((p) => p.rol === 'host').voz_e.length > 0 && res.cpu === undefined, 'el presentador lleva su voz por energía en `pistas`');

// ── el beat muy fuerte: la voz queda debajo de MARGEN_MIN → el beat baja hasta el borde ──
{
  const y = batalla({ vozDb: -4, beatDb: 4 });
  const s2 = path.join(dir, 'clip2.ogg');
  const r = await C.clipDeBatalla({ b: y.b, habla: y.habla, musica: y.musica, ruta: y.ruta, candidatosHost: new Set(['host']), salida: s2 });
  const n = r.niveles;
  ok(n.margen < C.MARGEN_MIN && n.beat_db < 0 && Math.abs(n.margen_final - C.MARGEN_MIN) <= 0.1,
    `beat ${n.margen} LU debajo de lo pedido: se baja ${n.beat_db} dB y la voz queda ${n.margen_final} LU arriba (el borde, no el centro)`);
}
// ── el beat muy bajo: la voz queda arriba de MARGEN_MAX → el beat sube hasta el borde ──
{
  const y = batalla({ vozDb: -4, beatDb: -18 });
  const r = await C.clipDeBatalla({ b: y.b, habla: y.habla, musica: y.musica, ruta: y.ruta, candidatosHost: new Set(['host']), salida: path.join(dir, 'clip3.ogg') });
  const n = r.niveles;
  ok(n.margen > C.MARGEN_MAX && n.beat_db > 0 && Math.abs(n.margen_final - C.MARGEN_MAX) <= 0.1,
    `beat ${n.margen} LU debajo de la voz: sube ${n.beat_db} dB hasta ${n.margen_final} LU`);
}
// ── una voz muy baja: se sube hasta el borde de la banda; una normal no se toca ──
{
  const y = batalla({ vozDb: -24, beatDb: -28 });
  const r = await C.clipDeBatalla({ b: y.b, habla: y.habla, musica: y.musica, ruta: y.ruta, candidatosHost: new Set(['host']), salida: path.join(dir, 'clip4.ogg') });
  const a = r.niveles.voces.ana, h = r.niveles.voces.host;
  ok(a.nivel_db < C.VOZ_MIN_DB && Math.abs(a.nivel_db + a.db - C.VOZ_MIN_DB) <= 0.1 && h.db === 0,
    `la voz de ana a ${a.nivel_db} dBFS sube ${a.db} dB hasta ${C.VOZ_MIN_DB}; el presentador (${h.nivel_db} dBFS) no se toca`);
}
// ── sin bot de música: el beat lo pone «dj» por su micrófono, y se anota; un micrófono abierto con ruido no es beat ──
{
  const y = batalla({ conBot: false, djDb: -8 });
  const r = await C.clipDeBatalla({ b: y.b, habla: y.habla, musica: y.musica, ruta: y.ruta, nombreDe: (id) => id, candidatosHost: new Set(['host']), salida: path.join(dir, 'clip5.ogg') });
  const dj = r.pistas.find((p) => p.rol === 'beat');
  ok(dj && dj.id === 'dj' && dj.por_mic && /beat por el micrófono de dj/.test(r.nota) && !r.pistas.some((p) => p.id === 'eva'),
    `sin bot, el beat de «dj» entra por su micrófono (${r.nota}); el tono del público, no`);
  const ruido = C.esBeatPersona(Float32Array.from({ length: 3000 }, (_, j) => -55 + Math.sin(j)), [[0, 150]], 150);
  ok(ruido === null, 'un micrófono abierto con ruido a −55 dB no es «beat por micrófono»');
  // (los perfiles medidos en G12/umbral_beat.mjs: un ventilador a −37 dBFS, parejo; alguien que habla con el cuarto ruidoso)
  const ventilador = C.esBeatPersona(Float32Array.from({ length: 3000 }, (_, j) => -37 + 1.2 * Math.sin(j * 1.7)), [[0, 150]], 150);
  const charla = C.esBeatPersona(Float32Array.from({ length: 3000 }, (_, j) => ((j * 0.05) % 2 < 1.6 ? -26 + 6 * Math.sin(j) : -48)), [[0, 150]], 150);
  const bajito = C.esBeatPersona(Float32Array.from({ length: 3000 }, (_, j) => -47 + (j % 10 < 2 ? 8 : 0) + 2 * Math.sin(j * 0.3)), [[0, 150]], 150);
  ok(ventilador === null && charla === null && bajito !== null,
    `ni un ventilador parejo a −37 dB ni alguien hablando sobre un cuarto ruidoso son beat; un beat bajito (−47 dB) sí (${JSON.stringify(bajito)})`);
}
// ── si no hay ninguna pista de los MCs, tira error (index.js corta entonces de la mezcla de todos, como antes) ──
{
  let tiro = '';
  try { await C.clipDeBatalla({ b: x.b, habla: x.habla, musica: x.musica, ruta: () => path.join(dir, 'no-existe.ogg'), salida: path.join(dir, 'clip6.ogg') }); } catch (e) { tiro = e.message; }
  ok(/ningún MC/.test(tiro), `sin las pistas, error con el porqué: «${tiro}»`);
}
// ── 🗜️ el compresor, sólo para la voz que cambia mucho de nivel ──
{
  const paso = 0.05, n = Math.round(150 / paso);
  const pareja = new Float32Array(n).map((_, j) => ((j * paso) % 4 < 3.4 ? -20 + 3 * Math.sin(j * 0.7) : -70));
  const sealeja = new Float32Array(n).map((_, j) => ((j * paso) % 4 < 3.4 ? (j * paso < 75 ? -20 : -34) + 3 * Math.sin(j * 0.7) : -70));
  const vz = [[0, 150]];
  const rp = C.rangoVoz(pareja, vz), rs = C.rangoVoz(sealeja, vz);
  ok(rp < C.COMP_RANGO_DB && rs > C.COMP_RANGO_DB, `una voz pareja varía ${rp.toFixed(1)} dB (sin compresor); una que se aleja 14 dB a la mitad, ${rs.toFixed(1)} dB (con compresor)`);
}

// ── 💻 cuánto cuesta ──
console.log(`\n  💻 esta batalla (${HASTA - DESDE} s, 4 pistas): ${((Date.now() - r0) / 1000).toFixed(1)} s de reloj, ${((cpu.user + cpu.system) / 1e6).toFixed(2)} s de CPU de node (más ffmpeg, aparte)`);
if (process.argv.includes('--medir')) {
  // una batalla de 600 s con 4 pistas: cada ffmpeg con -benchmark, sumado
  const T = 600, D = 30;
  const h2 = new Habla(), m2 = new Habla();
  const largaV = voz('largaV', -4, 300), largaB = beat('largaB', -8, 590);
  const r2 = {
    a: pista('a', [[D, largaV.slice(0, 7500)], [D + 300, largaV.slice(7500, 15000)]], D + T + 30, h2),
    b: pista('b', [[D + 150, largaV.slice(0, 7500)], [D + 450, largaV.slice(7500, 15000)]], D + T + 30, h2),
    h: pista('h', [[D + 1, largaV.slice(0, 600)], [D + 290, largaV.slice(600, 900)]], D + T + 30, h2),
    bot: pista('bot', [[D + 5, largaB]], D + T + 30, m2),
  };
  h2.t.delete('bot');
  const b2 = { desde: D, hasta: D + T, ids: ['a', 'b'], lados: [['a'], ['b']], nombres: ['A', 'B'], personas: [[{ n: 'A', id: 'a' }], [{ n: 'B', id: 'b' }]] };
  b2.guion = guion(b2, h2.t, m2.t);
  const bench = [];
  const conBench = (args) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-benchmark', ...args]); const m = r.stderr.toString().match(/utime=([\d.]+)s stime=([\d.]+)s/); if (m) bench.push(+m[1] + +m[2]); };
  const c0 = process.cpuUsage(), w0 = Date.now();
  await C.clipDeBatalla({ b: b2, habla: h2.t, musica: m2.t, ruta: (id) => r2[id], candidatosHost: new Set(['h']), salida: path.join(dir, 'larga.ogg'),
    medir: async (ruta, a, t) => { conBench(['-ss', String(a), '-t', String(t), '-i', ruta, '-ac', '1', '-ar', '16000', '-f', 'null', '-']); return medirTramo(ruta, a, t); } });
  const cN = process.cpuUsage(c0);
  const ffMedir = bench.reduce((s, x) => s + x, 0);
  bench.length = 0;
  const insL = ['a', 'b', 'h', 'bot'].flatMap((id) => ['-ss', String(D), '-t', String(T), '-i', r2[id]]);
  conBench(['-filter_complex_threads', '1', ...insL, '-filter_complex', '[0:a][1:a][2:a]amix=inputs=3:normalize=0,highpass=f=80[v];[v][3:a]amix=inputs=2:normalize=0,alimiter=limit=0.79:level=false[o]',
    '-map', '[o]', '-ac', '2', '-c:a', 'libopus', '-b:a', '64k', '-t', String(T), '-y', path.join(dir, 'larga2.ogg')]);
  const ffMezcla = bench.reduce((s, x) => s + x, 0);
  console.log(`  💻 600 s, 4 pistas: medir ${ffMedir.toFixed(1)} s de CPU de ffmpeg + ${((cN.user + cN.system) / 1e6).toFixed(1)} s de node · mezclar ${ffMezcla.toFixed(1)} s de ffmpeg · ${((Date.now() - w0) / 1000).toFixed(0)} s de reloj`);
}

fs.rmSync(dir, { recursive: true, force: true });
console.log(mal ? `\n❌ ${mal} mal` : '\n✅ todo bien');
process.exit(mal ? 1 : 0);
