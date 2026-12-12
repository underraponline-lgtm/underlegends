// 🧪 EL SELF-CHECK DEL GRABADOR, SIN RED Y SIN DISCORD (necesita ffmpeg).
//
//     node prueba.js
//
// Arma con ffmpeg dos tonos de verdad en Opus (como los manda Discord: 48 kHz, estéreo, 20 ms), los pasa por
// `PistaOpus` como si fueran dos personas que hablan en momentos distintos —con un corte de red en el medio— y después
// le pregunta a ffmpeg dónde suena cada uno. Pasa si:
//   · las dos pistas duran lo mismo que la grabación (el silencio se rellenó)
//   · cada voz suena en su segundo y calla donde calla (lo que dice `suena()`, lejos de los bordes)
//   · el corte de red no corre la pista: los paquetes atrasados se escriben seguidos
//   · la mezcla de las dos (lo que hace `mezclar()` de index.js) se decodifica entera
// Si falta ffmpeg, lo dice y sale con 1: sin él no hay mezcla, así que en Railway tiene que estar (ver el Dockerfile).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PistaOpus, muestrasDe, crcOgg, SILENCIO } from './ogg.js';
import { mezclar, partir, sonoridad, ganancia, VOZ_LUFS } from './mezcla.js';
import { MedidorVoz, bandaDe } from './calidad.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'grabador-prueba-'));
let mal = 0;
const ok = (cond, que) => { console.log((cond ? '  ✅ ' : '  ❌ ') + que); if (!cond) mal++; };

try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch (e) {
  console.log('❌ falta ffmpeg: sin él no hay mezcla');
  process.exit(1);
}

/** Los paquetes Opus de un .ogg (lector mínimo: junta los segmentos de cada página). */
function paquetesDe(ruta) {
  const b = fs.readFileSync(ruta);
  const out = [];
  let i = 0, partido = [];
  while (i < b.length) {
    if (b.toString('latin1', i, i + 4) !== 'OggS') throw new Error('no es Ogg en ' + i);
    const n = b[i + 26];
    const lazos = b.subarray(i + 27, i + 27 + n);
    let p = i + 27 + n;
    for (const l of lazos) {
      partido.push(b.subarray(p, p + l));
      p += l;
      if (l < 255) { out.push(Buffer.concat(partido)); partido = []; }
    }
    i = p;
  }
  return out.slice(2);       // sin OpusHead ni OpusTags
}

/** Un tono de `seg` segundos en paquetes Opus como los de Discord. */
function tono(hz, seg) {
  const f = path.join(dir, 'tono' + hz + '.ogg');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `sine=frequency=${hz}:duration=${seg}:sample_rate=48000`,
    '-ac', '2', '-c:a', 'libopus', '-b:a', '64k', '-frame_duration', '20', f]);
  return paquetesDe(f);
}

/** Seis segundos de «voz» de prueba con un filtro y unos ajustes del codificador: los casos de calidad.js. */
function voz(nombre, filtro = 'anull', cod = ['-b:a', '64k']) {
  const f = path.join(dir, nombre + '.ogg');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=300:duration=6:sample_rate=48000',
    '-af', filtro, '-ac', '2', '-c:a', 'libopus', ...cod, '-frame_duration', '20', f]);
  return paquetesDe(f).slice(1);
}

/** Lo que mide calidad.js de una ventana con esos paquetes; `cae(i)` simula los que la red perdió. */
async function medir(paquetes, cae = () => false, m = new MedidorVoz('x')) {
  paquetes.forEach((p, i) => { if (!cae(i)) m.agregar(p, i * 20); });
  return m.ventana(dir);
}

/** LUFS de un tramo de un audio. */
function lufsEntre(ruta, a, b) {
  const t = path.join(dir, `tramo-${a}.ogg`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(a), '-to', String(b), '-i', ruta, '-c', 'copy', t]);
  return sonoridad(t);
}

/** ¿Suena algo alrededor de cada instante de `ts` (±50 ms, RMS por encima de -40 dB)? Lejos de los bordes a
 * propósito: el codificador de prueba agrega su propio arranque y medir justo en el borde mide eso, no al grabador. */
function suena(ruta, ts) {
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', ruta, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'],
    { maxBuffer: 1 << 28 });
  return ts.map((t) => {
    const i0 = Math.round((t - 0.05) * 8000), n = 800;
    let s = 0;
    for (let j = 0; j < n; j++) { const k = (i0 + j) * 2; const x = k + 1 < pcm.length ? pcm.readInt16LE(k) : 0; s += x * x; }
    return 20 * Math.log10(Math.sqrt(s / n) / 32768 + 1e-9) > -40 ? 1 : 0;
  }).join('');
}
const dura = (ruta) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', ruta]).toString().trim());

console.log('🎙️ el grabador, sin red');

// ── lo de base ──
ok(crcOgg(Buffer.from('OggS')) === 0x5fb0a94f, 'el CRC de Ogg es el del estándar');
ok(muestrasDe(SILENCIO) === 960, 'el paquete de silencio dura 20 ms');
// ffmpeg da 51: el primero es el arranque del codificador. Se usan 50, un segundo justo
const a = tono(440, 1).slice(0, 50), b = tono(880, 1).slice(0, 50);
ok(a.length === 50 && a.every((p) => muestrasDe(p) === 960), 'los paquetes de prueba son de 20 ms, como los de Discord');

// ── dos personas: A habla en el segundo 0,5 y en el 3; B en el 2 con un corte de red de 200 ms en el medio ──
const pa = new PistaOpus(path.join(dir, 'a.ogg'), 1);
const pb = new PistaOpus(path.join(dir, 'b.ogg'), 2);
a.forEach((p, i) => pa.agregar(p, 500 + i * 20));
a.forEach((p, i) => pa.agregar(p, 3000 + i * 20));
b.forEach((p, i) => {
  // del paquete 20 al 29 la red se trabó: llegan los diez juntos, 200 ms tarde
  const t = 2000 + i * 20;
  pb.agregar(p, i >= 20 && i < 30 ? 2000 + 30 * 20 : t);
});
pb.silencioHasta(4000);      // la grabación terminó en el segundo 4: la pista de B se rellena hasta ahí
pa.cerrar(); pb.cerrar();
ok(Math.abs(dura(pa.ruta) - 4.0) < 0.06, 'la pista de A dura lo que la grabación (' + dura(pa.ruta).toFixed(2) + ' s)');
ok(Math.abs(dura(pb.ruta) - 4.0) < 0.06, 'la de B también, con el corte de red adentro (' + dura(pb.ruta).toFixed(2) + ' s)');

//: los instantes que se miran, y qué tiene que sonar en cada uno
const T = [0.2, 1.0, 1.8, 2.1, 2.5, 2.9, 3.1, 3.5];
const esperoA = '01000011', esperoB = '00011100';
ok(suena(pa.ruta, T) === esperoA, 'A suena de 0,5 a 1,5 y de 3 a 4 (' + suena(pa.ruta, T) + ')');
ok(suena(pb.ruta, T) === esperoB, 'B suena de 2 a 3, sin correrse por el corte de red (' + suena(pb.ruta, T) + ')');

// ── la mezcla ──
const sale = path.join(dir, 'mezcla.ogg');
await mezclar([pa.ruta, pb.ruta], sale);
ok(Math.abs(dura(sale) - 4.0) < 0.1, 'la mezcla dura 4 s (' + dura(sale).toFixed(2) + ')');
const esperoM = [...esperoA].map((x, i) => String(Number(x) | Number(esperoB[i]))).join('');
ok(suena(sale, T) === esperoM, 'en la mezcla suenan las dos, cada una en su lugar (' + suena(sale, T) + ')');

// ── partirla para Discord: tres partes de ~1,4 s, que juntas dan lo mismo ──
const partes = await partir(sale, Math.ceil(fs.statSync(sale).size / 2.5));
ok(partes.length >= 2, 'una mezcla más grande que el tope sale en partes (' + partes.length + ')');
ok(Math.abs(partes.reduce((s, p) => s + dura(p), 0) - dura(sale)) < 0.15, 'las partes suman lo que la mezcla');

// ── 🩺 cómo se escucha cada voz (calidad.js) ──
console.log('🩺 cómo se escucha cada voz');
ok(bandaDe(Buffer.from([0x00])) === 'NB' && bandaDe(Buffer.from([0x40])) === 'WB' && bandaDe(Buffer.from([0xe0])) === 'FB'
  && bandaDe(SILENCIO) === 'FB', 'la banda sale del primer byte del paquete');
const normal = voz('normal');
const rN = await medir(normal);
ok(rN.problema === null, `una voz normal no tiene problema (${rN.medida.db.toFixed(1)} dB, ${(rN.medida.perdida * 100).toFixed(1)} % perdido)`);
const rB = await medir(voz('bajo', 'volume=-18dB'));
ok(rB.problema === 'bajo', `una voz 18 dB más baja es «bajito» (${rB.medida.db?.toFixed(1)} dB)`);
const rS = await medir(voz('satura', 'volume=24dB,aformat=sample_fmts=s16'));
ok(rS.problema === 'satura', `una voz que pega en el tope «satura» (${rS.medida.db?.toFixed(1)} dB)`);
const rT = await medir(voz('telefono', 'anull', ['-b:a', '12k', '-cutoff', '4000']));
ok(rT.problema === 'telefono', `una voz en banda angosta es «calidad de teléfono» (${(rT.medida.angosta * 100).toFixed(0)} % angosta)`);
const rC = await medir(normal, (i) => i % 8 === 3);
ok(rC.problema === 'corta' && Math.abs(rC.medida.perdida - 0.125) < 0.02,
  `perder 1 de cada 8 paquetes «se corta» (${(rC.medida.perdida * 100).toFixed(1)} %)`);
// el corte de red de la prueba de arriba: diez paquetes atrasados que llegan juntos NO son pérdida
const mE = new MedidorVoz('e');
normal.forEach((p, i) => mE.agregar(p, i >= 100 && i < 110 ? 2200 : i * 20));
const rE = await mE.ventana(dir);
ok(rE.medida.perdida < 0.01, `un corte de red que después entrega todo no cuenta como pérdida (${(rE.medida.perdida * 100).toFixed(1)} %)`);
// el aviso: recién a la segunda ventana seguida, y una sola vez
const mA = new MedidorVoz('a');
const bajo = voz('bajo2', 'volume=-18dB');
const avisos = [];
for (let k = 0; k < 3; k++) avisos.push((await medir(bajo, () => false, mA)).avisar);
ok(avisos.join() === 'false,true,false', 'avisa a los 20 s del mismo problema, y una sola vez (' + avisos.join() + ')');
ok(mA.resumen().color === '🟡' && mA.resumen().peor === 'bajo', 'el informe lo da 🟡 bajito');
// 🩺 el informe del evento entero va por la parte de lo que habló (21/11/2026: 2 ventanas en 2 horas eran 🔴)
const colorCon = (ventanas, problemas) => { const m = new MedidorVoz('x'); Object.assign(m.total, { ventanas, problemas }); return m.resumen(); };
const c1 = colorCon(100, { corta: 2 }), c2 = colorCon(100, { corta: 12 }), c3 = colorCon(100, { corta: 30 }), c4 = colorCon(100, { bajo: 40 });
ok(c1.color === '🟢' && !c1.peor && c2.color === '🟡' && c2.peor === 'corta' && Math.abs(c2.parte - 0.12) < 1e-9
  && c3.color === '🔴' && c4.color === '🟡',
`20 s con cortes en un evento largo no lo pintan (🟢); el 12 % es 🟡 y el 30 %, 🔴; «bajito» nunca pasa de 🟡 (${[c1, c2, c3, c4].map((c) => c.color).join(' ')})`);

// ── 🎛️ cada voz al mismo volumen ──
console.log('🎛️ cada voz al mismo volumen');
const pf = new PistaOpus(path.join(dir, 'fuerte.ogg'), 5), pd = new PistaOpus(path.join(dir, 'floja.ogg'), 6);
voz('fuerte2', 'volume=6dB').forEach((p, i) => pf.agregar(p, i * 20));
voz('floja2', 'volume=-12dB').forEach((p, i) => pd.agregar(p, 7000 + i * 20));
pf.silencioHasta(13000); pd.silencioHasta(13000);
pf.cerrar(); pd.cerrar();
const lf = await sonoridad(pf.ruta), ld = await sonoridad(pd.ruta);
const cada = [{ db: ganancia(lf) }, { db: ganancia(ld) }];
const sale2 = path.join(dir, 'pareja.ogg');
await mezclar([pf.ruta, pd.ruta], sale2, cada);
const a1 = await lufsEntre(sale2, 1, 5), a2 = await lufsEntre(sale2, 8, 12);
ok(Math.abs(lf - ld) > 15, `las dos voces entran muy distintas (${lf.toFixed(1)} y ${ld.toFixed(1)} LUFS)`);
ok(Math.abs(a1 - a2) < 2 && Math.abs(a1 - VOZ_LUFS) < 3,
  `en la mezcla quedan parejas, cerca de ${VOZ_LUFS} (${a1.toFixed(1)} y ${a2.toFixed(1)} LUFS)`);
const pico = Number(spawnSync('ffmpeg', ['-nostats', '-i', sale2, '-af',
  'astats=measure_overall=Peak_level:measure_perchannel=none', '-f', 'null', '-']).stderr.toString()
  .match(/Peak level dB: (-?[0-9.]+)/)?.[1] ?? 99);
ok(pico < 0, `nada pasa del tope (pico ${pico.toFixed(1)} dB)`);

// ── 🎙️ la voz de la prueba de micro ──
console.log('🎙️ la voz de la prueba de micro');
const { FRASES } = await import('./microfono.js');
const VOZ = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'voz');
const faltan = FRASES.filter((k) => !fs.existsSync(path.join(VOZ, k + '.ogg')));
ok(!faltan.length, 'están las ' + FRASES.length + ' frases' + (faltan.length ? ' (faltan: ' + faltan.join(', ') + ')' : ''));
const textos = JSON.parse(fs.readFileSync(path.join(VOZ, 'frases.json'), 'utf8'));
ok(FRASES.every((k) => k === 'cuenta' || textos[k]), 'cada frase tiene su texto en frases.json (la cuenta se arma aparte)');
ok(!Object.entries(textos).some(([k, v]) => k !== '_leeme' && /beat/i.test(v)), 'en lo que dice ULAYA va «bit», no «beat» (Piper lo lee como se escribe)');
{
  const d = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(VOZ, 'cuenta.ogg')]).toString());
  ok(d > 2.5 && d < 3.6, `la cuenta suelta (para la prueba sin beat) dura ~3 s: cuatro golpes a 90 BPM (${d.toFixed(2)} s)`);
}
ok(['tres', 'dos', 'uno', 'tiempo'].every((p) => fs.existsSync(path.join(VOZ, 'cuenta', p + '.wav'))),
  'están las cuatro palabras de la cuenta que eligió Dlx (voz/cuenta/, la versión A)');
const de20 = FRASES.filter((k) => !faltan.includes(k)).every((k) => paquetesDe(path.join(VOZ, k + '.ogg')).every((p) => muestrasDe(p) === 960));
ok(de20, 'todas en paquetes de 20 ms: Discord las recibe sin volver a codificar');
// el mismo camino que usa @discordjs/voice al hablar: Ogg Opus -> reproductor, sin codificador de Opus instalado
const { createAudioPlayer, createAudioResource, StreamType, AudioPlayerStatus, entersState, NoSubscriberBehavior } = await import('@discordjs/voice');
const rep = createAudioPlayer({ behaviors: { noSubscriber: NoSubscriberBehavior.Play } });
let sono = false;
try {
  rep.play(createAudioResource(fs.createReadStream(path.join(VOZ, 'bien.ogg')), { inputType: StreamType.OggOpus }));
  await entersState(rep, AudioPlayerStatus.Playing, 5000);
  await entersState(rep, AudioPlayerStatus.Idle, 15000);
  sono = true;
} catch (e) { /* abajo */ }
ok(sono, 'el reproductor de Discord pasa una frase de punta a punta');
rep.stop();

// ── 🚦 los límites de la prueba de micro ──
console.log('🚦 los límites');
const { limite, textoLimite, beats, POR_PERSONA_HORA, ENTRE_PRUEBAS_S, POR_SERVIDOR_HORA } = await import('./microfono.js');
const T0 = 1_000_000_000_000, MIN = 60000;
ok(limite([], [], T0) === null, 'la primera prueba pasa');
ok(limite([T0 - 30000], [], T0)?.por === 'seguido', `dos pruebas en menos de ${ENTRE_PRUEBAS_S} s: «espera un minuto»`);
const tres = Array.from({ length: POR_PERSONA_HORA }, (_, i) => T0 - (50 - i * 10) * MIN);
const lp = limite(tres, [], T0);
ok(lp?.por === 'persona' && Math.round(lp.en / MIN) === 10, `la ${POR_PERSONA_HORA + 1}.ª en la hora no pasa, y dice cuánto falta (${Math.round((lp?.en || 0) / MIN)} min)`);
ok(limite(tres.map((t) => t - 61 * MIN), [], T0) === null, 'las de hace más de una hora ya no cuentan');
const sv = Array.from({ length: POR_SERVIDOR_HORA }, (_, i) => T0 - i * MIN);
ok(limite([], sv, T0)?.por === 'servidor', `${POR_SERVIDOR_HORA} en una hora en el servidor: no entra nadie más`);
ok(/10 min/.test(textoLimite(lp, '123')) && textoLimite(lp, '123').includes('<@123>'), 'el aviso del límite lo menciona y dice los minutos');
// los beats: cada uno con permiso (en datos/beatmakers.json o de uso libre), de ~30 s y en paquetes de 20 ms
const permisos = JSON.parse(fs.readFileSync(path.join(VOZ, '..', '..', 'datos', 'beatmakers.json'), 'utf8')).beatmakers.map((b) => b.nombre);
const bs = beats();
ok(bs.every((b) => b.uso_libre || permisos.includes(b.beatmaker)),
  `los ${bs.length} beats son de beatmakers con permiso o de uso libre`);
ok(bs.every((b) => paquetesDe(path.join(VOZ, 'beats', b.archivo)).every((p) => muestrasDe(p) === 960)),
  'cada beat va en paquetes de 20 ms (Discord lo manda sin recodificar)');
ok(bs.every((b) => b.titulo && b.beatmaker), 'cada beat tiene título y beatmaker para el crédito');

// 🥊 la cuenta adentro de cada beat (Dlx: «3 2 1… cuando la 4.ª barra va a acabar»)
console.log('🥊 la cuenta adentro del beat');
for (const b of bs) {
  const g = b.golpe_s, c = b.cuenta_s || [];
  const dur = dura(path.join(VOZ, 'beats', b.archivo));
  ok(c.length === 4 && c.every((t, i) => i === 0 || Math.abs(t - c[i - 1] - g) < 0.002)
    && Math.abs(b.entra_s - c[3] - g) < 0.002,
  `${b.titulo}: las cuatro palabras van golpe a golpe y el MC entra un golpe después de «¡Tiempo!»`);
  ok(Math.abs(b.entra_s - 0.03 - 16 * g) < 0.01, `${b.titulo}: antes de la entrada hay justo 4 barras (${(b.entra_s / (4 * g)).toFixed(2)})`);
  ok(dur - b.entra_s >= 20, `${b.titulo}: después de la entrada hay ${(dur - b.entra_s).toFixed(0)} s de beat (el micro escucha hasta 20)`);
  // cada palabra, contra el mismo golpe una barra antes, medido sobre el archivo que sale
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(VOZ, 'beats', b.archivo), '-ac', '1', '-ar', '8000',
    '-f', 's16le', '-'], { maxBuffer: 1 << 28 });
  const db = (a, z) => {
    let s = 0, n = 0;
    for (let i = Math.round(a * 8000); i < Math.round(z * 8000); i++) { const x = pcm.readInt16LE(2 * i); s += x * x; n++; }
    return 10 * Math.log10(s / n + 1e-9);
  };
  const sobre = c.map((t) => db(t - 0.03, t + 0.3) - db(t - 4 * g - 0.03, t - 4 * g + 0.3));
  ok(sobre.every((v) => v >= 6), `${b.titulo}: cada palabra se oye sobre el beat (${sobre.map((v) => '+' + v.toFixed(0)).join(' ')} dB)`);
}

// ── 🚪 cuando no puede entrar (entrada.js, 25/11/2026: aislada en FRZ, reintentaba cada 2 min toda la noche) ──
console.log('\n🚪 cuando no puede entrar\n');
{
  const N = await import('./entrada.js');
  const hora = (d) => `${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  const F = new N.Fallas();
  const t = Date.UTC(2026, 10, 25, 4, 20);   // 11:20 PM ET
  ok(F.puede('frz', t), 'sin fallas, se puede probar');
  const f1 = F.fallo('frz', 'aborted', t);
  ok(!F.puede('frz', t + 60000) && F.puede('frz', t + 2 * 60000), 'después de la 1.ª espera 2 min, no 20 s');
  F.fallo('frz', 'aborted', t + 2 * 60000);
  const f3 = F.fallo('frz', 'aborted', t + 7 * 60000);
  ok(f3 === f1 && f3.n === 3 && f3.hasta === t + 17 * 60000, `la 3.ª espera 10 min, y es la misma fila (${f3.n} intentos)`);
  for (let i = 0; i < 6; i++) F.fallo('frz', 'aborted', F.m.get('frz').hasta);
  const f9 = F.m.get('frz');
  ok(f9.hasta - f9.ultima === 30 * 60000, 'la espera no pasa de 30 min');
  // aislada un día: no se prueba hasta que se le termine
  const fin = t + 23 * 3600000;
  const G = new N.Fallas();
  const fa = G.fallo('frz', 'aislada', t, fin);
  ok(!G.puede('frz', fin - 1000) && G.puede('frz', fin + 20000) && fa.aislada === fin, 'aislada: espera hasta que se le termine el timeout');
  ok(N.motivoDe('aislada', fin, hora).includes('aislada (timeout)') && N.motivoDe('aislada', fin, hora).includes(hora(new Date(fin))),
    'el por qué dice «aislada» y hasta qué hora');
  ok(/30 s/.test(N.motivoDe('The operation was aborted', null, hora)), 'sin timeout, un «aborted» se explica como que no terminó de conectar');
  // otro evento: una falla mucho después de la anterior arranca de cero (mensaje nuevo)
  fa.aviso = '123';
  const otra = G.fallo('frz', 'aborted', fin + N.OTRO_EVENTO_MIN * 60000 + 1);
  ok(otra !== fa && otra.n === 1 && otra.aviso === null, 'una falla de otro evento es una fila nueva, sin el mensaje del anterior');
  // entró: se olvida la racha y devuelve lo que había, para decir en Logs que al final entró
  const ya = G.entro('frz');
  ok(ya === otra && G.puede('frz', fin) && !G.m.has('frz'), 'al entrar se olvida la racha');
  const txt = N.textoFalla({ servidor: 'Freestyle Zone', canal: '1493753925185310831', porque: 'había 7 personas', f: f3, horaET: hora });
  ok(txt.includes('No pude entrar a grabar') && txt.includes(`${f3.n} intentos`) && txt.includes('Vuelvo a probar a las'),
    'el mensaje de Logs: título, intentos y cuándo vuelve a probar');
  const txt2 = N.textoFalla({ servidor: 'FRZ', canal: '1', porque: 'x', f: f3, horaET: hora, entro: t + 20 * 60000 });
  ok(txt2.includes('Al final entré') && !txt2.includes('Vuelvo a probar'), 'si al final entró, lo dice en el mismo mensaje');
  ok(N.textoFalla({ servidor: 'FRZ', canal: '1', porque: 'x', f: fa, horaET: hora, sacada: true }).includes('Me sacaron'),
    'si la aislaron adentro, dice que la sacaron');
}

// ── 🎙️👀 los micrófonos y el público de las llamadas en vivo (vivo.js, 21/11/2026) ──
console.log('\n🎙️👀 las llamadas en vivo: micrófonos y público\n');
{
  const V = await import('./vivo.js');
  const A = await import('../bot/avisos.js');
  ok(V.claveCiclo('abc') === await A.claveCiclo('abc'), 'la clave del ciclo da lo mismo que la del Worker');
  const e = (id, canal, x = {}) => Object.assign({ id, canal, bot: false, mute: false, selfMute: false, deaf: false, selfDeaf: false, suppress: false }, x);
  const est = [e('3', 'c1'), e('1', 'c1', { selfMute: true }), e('2', 'c1', { selfDeaf: true }), e('9', 'c1', { bot: true }),
    e('4', 'c2'), e('5', 'c2', { suppress: true }), e('6', null), e('7', 'afk')];
  const m = V.microfonos(est);
  ok(m.ab.join() === '3,4,7' && m.en.join() === '1,2,3,4,5,7',
    'micrófonos: abiertos sin silenciar, ensordecer ni escenario; en la llamada, todos menos los bots (como en_llamada.py)');
  ok([...V.llamadasDelEvento(est, ['c2', 'c9'], 'afk')].join() === 'c2,c9', 'con las llamadas de competencia conocidas, ésas');
  ok([...V.llamadasDelEvento(est, null, 'afk')].join() === 'c1', 'sin conocerlas, la que tiene más gente (sin bots ni la de AFK)');
  ok(V.oyentes(est, new Set(['c1'])).join() === '1,3', 'el público: silenciado vale, ensordecido no, los bots no');
  const T = Date.parse('2026-11-21T21:00:00Z');
  const ll = [{ id: '1000001', g: '111111', sv: 'FFA', ed: T - 10 * 60000 }, { id: '1000002', g: '111111', sv: 'FFA', ed: T - 5 * 60000 },
    { id: '1000003', g: '222222', sv: 'DRA', ed: T - 4 * 3600000 }, { id: 'x', g: '333333', ed: T }, { id: '1000004', g: '444444', sv: 'CH', pub: T - 60 * 60000 }];
  const j3 = V.enJuego(ll, T, 3), j45 = V.enJuego(ll, T, 0.75);
  ok(Object.keys(j3).sort().join() === '111111,444444' && j3['111111'].llave === '1000002' && j3['444444'].sv === 'CH',
    'en juego: la llave más nueva de cada servidor, de las últimas 3 horas');
  ok(Object.keys(j45).join() === '111111', 'para el público, sólo la tocada hace menos de 45 minutos');

  // una vuelta entera, con un Discord y un Worker de mentira
  const vs = (id, ch, x = {}) => ({ id, channelId: ch, member: { user: { bot: !!x.bot } }, serverMute: false, selfMute: !!x.mudo,
    serverDeaf: false, selfDeaf: !!x.sordo, suppress: false });
  const voz = new Map([['701', vs('701', 'comp')], ['702', vs('702', 'comp', { mudo: true })], ['703', vs('703', 'comp', { sordo: true })],
    ['704', vs('704', 'charla')], ['799', vs('799', 'comp', { bot: true })]]);
  const client = { on() {}, guilds: { cache: new Map([['111111', { id: '111111', afkChannelId: 'afk', voiceStates: { cache: voz } }]]) } };
  const pedidos = [];
  let falla = false;
  const fetchFalso = async (url, op = {}) => {
    const ruta = String(url).replace(V.VIGIA, '');
    pedidos.push({ ruta, h: op.headers || {}, b: op.body ? JSON.parse(op.body) : null });
    if (ruta === '/avisos/vivo') return new Response(JSON.stringify({ llaves: [{ id: '1000002', g: '111111', sv: 'FFA', ed: Date.now() - 60000 }] }));
    if (falla) return new Response('{}', { status: 500 });
    return new Response(JSON.stringify({ ok: true, premiados: 0 }));
  };
  const L = new V.LlamadasVivo({ client, token: 'abc', canalesDe: () => null, anotar: () => {}, fetch: fetchFalso });
  const t0 = Date.now();
  await L.minuto(t0);
  const mic = pedidos.find((p) => p.ruta === '/avisos/voz-vivo');
  ok(mic && mic.h['x-lg-ciclo'] === V.claveCiclo('abc') && mic.b.g['111111'].sv === 'FFA' && mic.b.g['111111'].ab.join() === '701,704'
    && mic.b.g['111111'].en.join() === '701,702,703,704',
  'los micrófonos van al objeto con la clave del ciclo, en el formato de en_llamada.py', JSON.stringify(mic && mic.b));
  await L.minuto(t0 + 20000);   // (en la prueba es un minuto más del público: en Railway, minuto() va cada 60 s)
  ok(pedidos.filter((p) => p.ruta === '/avisos/voz-vivo').length === 1, 'sin cambios, no se repite antes del latido');
  for (let i = 1; i <= 4; i++) await L.minuto(t0 + i * 60000);
  ok(!pedidos.some((p) => p.ruta === '/avisos/publico'), 'a los 4 minutos, la tanda del público todavía se junta');
  falla = true;
  await L.minuto(t0 + 5 * 60000);
  const p1 = pedidos.filter((p) => p.ruta === '/avisos/publico').pop();
  ok(p1 && p1.b.llave === '1000002' && p1.b.min['701'] === 7 && p1.b.min['702'] === 7 && !('703' in p1.b.min) && !('704' in p1.b.min)
    && !('799' in p1.b.min) && L.tandas.size === 1,
  'a los 5 minutos sale la tanda: los de la llamada del evento (silenciado vale; ensordecido, en otro canal o bot, no)', JSON.stringify(p1 && p1.b));
  falla = false;
  await L.minuto(t0 + 6 * 60000);
  const p2 = pedidos.filter((p) => p.ruta === '/avisos/publico').pop();
  ok(p2 && p2.b.tanda === p1.b.tanda && p2.b.min['701'] === 8 && L.tandas.size === 0,
    'si no llegó, sale de nuevo con el MISMO id (el objeto no la cuenta dos veces) y lo de ese minuto adentro');
  ok(!('ha' in mic.b.g['111111']) && !('nk' in mic.b.g['111111']), 'sin grabación en ese servidor, la foto es la de siempre (sin `ha`)');

  // 🕵️ lo que se rapea, para las pistas en vivo (01/12/2026): `rapeoReciente()` sobre la grabación en curso
  const B = await import('./batallas.js');
  const h = new B.Habla(), mu = new B.Habla();
  const hablar = (hh, id, a, b, respira = 0) => { for (let ms = a * 1000; ms < b * 1000; ms += 20) if (!respira || (ms / 1000 - a) % 4 < 4 - respira) hh.agregar(id, ms); };
  hablar(h, '710000000000000001', 900, 960);              // Ana, hace rato (fuera de la ventana; los tramos llegan en orden)
  hablar(h, '710000000000000001', 1000, 1060, 0.6);       // Ana rapea un minuto, respirando
  hablar(h, '710000000000000002', 1062, 1120, 0.6);       // Bea le contesta
  hablar(h, '710000000000000003', 1100, 1102);            // el presentador: «¡tiempo!»
  for (let s = 1101; s < 1120; s += 4) hablar(h, '710000000000000004', s, s + 1);   // alguien del público, de a ratos
  hablar(mu, 'beatbot', 990, 1080);                       // el beat, hasta 1080
  const r = V.rapeoReciente({ habla: h.t, musica: mu.t, ms: 1125 * 1000 });
  ok(r && Object.keys(r.ha).sort().join() === '710000000000000001,710000000000000002' && r.ha['710000000000000002'] > 40 && r.mv === true
    && r.mu === 90, `rapean Ana y Bea en los últimos ${V.RAPEO_VENTANA_S} s; el presentador y el público no; el beat sonó 90 s (${JSON.stringify(r)})`);
  const r2 = V.rapeoReciente({ habla: h.t, musica: mu.t, ms: 1300 * 1000 });
  ok(r2 && !Object.keys(r2.ha).length && r2.mu === 0 && r2.mv === true, 'tres minutos después ya no rapea nadie, y no suena el beat (pero sonó en la noche)');
  ok(V.rapeoReciente(null) === null && V.apodoLimpio('  Ana\n\t🇦🇷 ') === 'Ana 🇦🇷', 'sin grabación, nada; el apodo, en una línea');
  // 🔊 (12/12/2026, P1) un micrófono abierto con ruido NO rapea: MedidorVoz cuenta cuánto de lo que manda es voz
  {
    const FR = ['hola', 'bajo', 'corta', 'noteoigo', 'satura', 'telefono', 'escucha', 'otravez', 'deauno', 'bien'];
    const fv = path.join(dir, 'frases.ogg'), fr = path.join(dir, 'ruido45.ogg');
    execFileSync('ffmpeg', ['-v', 'error', '-y', ...FR.flatMap((f) => ['-i', path.join(path.dirname(fileURLToPath(import.meta.url)), 'voz', f + '.ogg')]),
      '-filter_complex', FR.map((_, i) => `[${i}:a]`).join('') + `concat=n=${FR.length}:v=0:a=1,aloop=loop=-1:size=2e6,atrim=0:20`,
      '-ar', '48000', '-ac', '2', '-c:a', 'libopus', '-b:a', '64k', '-frame_duration', '20', fv]);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'anoisesrc=c=pink:a=0.05:d=20:r=48000',
      '-ac', '2', '-c:a', 'libopus', '-b:a', '64k', '-frame_duration', '20', fr]);
    // dos ventanas de 10 s de cada uno, a partir del segundo 1000 de la grabación
    const dosVentanas = async (paq) => {
      const m = new MedidorVoz('v');
      for (let w = 0; w < 2; w++) {
        paq.slice(w * 500, (w + 1) * 500).forEach((p, i) => m.agregar(p, 1000e3 + (w * 500 + i) * 20));
        await m.ventana(dir);
      }
      return m.ventanas;
    };
    const vV = await dosVentanas(paquetesDe(fv).slice(1)), vR = await dosVentanas(paquetesDe(fr).slice(1));
    const pV = V.parteVoz(vV, 990e3, 1030e3), pR = V.parteVoz(vR, 990e3, 1030e3);
    ok(pV >= 0.5 && pR < 0.2, `de lo que manda, voz: la voz grabada ${(pV * 100).toFixed(0)} %, el micrófono abierto con ruido rosa a −44 dB ${(pR * 100).toFixed(0)} %`);
    // los dos «rapean» por paquetes (20 s seguidos); con la medición, sólo la voz
    const h3 = new B.Habla();
    hablar(h3, '720000000000000001', 1000, 1020); hablar(h3, '720000000000000002', 1000, 1020);
    const voz3 = new Map([['720000000000000001', vV], ['720000000000000002', vR]]);
    const sin = V.rapeoReciente({ habla: h3.t, musica: mu.t, ms: 1025e3 }), con = V.rapeoReciente({ habla: h3.t, musica: mu.t, ms: 1025e3, voz: voz3 });
    ok(Object.keys(sin.ha).length === 2 && Object.keys(con.ha).join() === '720000000000000001',
      `por paquetes «rapean» los dos; con la voz medida, sólo el que habla (${Object.keys(con.ha).join()})`);
  }
  // y viaja con la foto de los micrófonos, con el apodo de quien rapea
  const gm = new Map([['710000000000000001', { displayName: '#3 | Ana' }], ['710000000000000002', { displayName: 'Bea' }]]);
  const client2 = { on() {}, guilds: { cache: new Map([['111111', { id: '111111', afkChannelId: 'afk', voiceStates: { cache: voz },
    members: { cache: gm } }]]) } };
  const L2 = new V.LlamadasVivo({ client: client2, token: 'abc', anotar: () => {}, fetch: fetchFalso,
    hablaDe: (gid) => (gid === '111111' ? { habla: h.t, musica: mu.t, ms: 1125 * 1000 } : null) });
  pedidos.length = 0;
  await L2.minuto(Date.now());
  const m2 = (pedidos.find((p) => p.ruta === '/avisos/voz-vivo') || { b: { g: {} } }).b.g['111111'] || {};
  ok(m2.ab && m2.ha && m2.ha['710000000000000001'] > 0 && m2.mu === 90 && m2.mv === true && m2.nk['710000000000000001'] === '#3 | Ana'
    && m2.nk['710000000000000002'] === 'Bea', 'con grabación, la foto lleva quién rapea, el beat y sus apodos', JSON.stringify(m2));
}

// ── ⚔️ cada batalla en la grabación (batallas.js, 21/11/2026) ──
console.log('\n⚔️ cada batalla en la grabación\n');
{
  // 🛟💾 lo de reserva (reserva.js, 25/11/2026): el plan B sin vigía y el largo de una grabación recuperada
  const RS = await import('./reserva.js');
  const H0 = Date.parse('2026-11-24T20:00:00Z');
  ok(!RS.caidoDesde(H0 - 9 * 60000, H0) && RS.caidoDesde(H0 - 11 * 60000, H0), 'el vigía se da por caído recién a los 10 min sin contestar');
  const evs = [['111111111111111111', H0 + 20 * 60000, '9'], ['222222222222222222', H0 + 3 * 3600000, '9'], ['333333333333333333', H0 - 5 * 3600000, '9']];
  const ya = RS.anunciosDeAhora(evs, H0).map((f) => f[0]);
  ok(ya.length === 1 && ya[0] === '111111111111111111', 'de los anuncios guardados, los de ahora: el que arranca en 20 min sí; el de dentro de 3 h y el de hace 5 h, no');
  ok(RS.anunciosDeAhora(evs, H0 + 3 * 3600000).map((f) => f[0]).join() === '111111111111111111,222222222222222222',
    'y 3 h después, con el vigía caído, entra el que se había guardado para más tarde');
  // ✂️⏸️ el evento que se corta a medias (25/11/2026)
  const AH = Date.parse('2026-11-25T23:00:00Z');
  const D = (o) => RS.decidirFin(Object.assign({ ahora: AH }, o));
  ok(D({}).que === 'seguir' && D({ vacia: true }).que === 'terminar' && D({ quieta: true, llaveVista: true, cerrada: true }).que === 'terminar',
    'sin avisos y con la llave terminada, como siempre: se vació o terminó → entrega');
  ok(D({ aviso: { tipo: 'cancelado', pub: AH } }).que === 'terminar' && D({ aviso: { tipo: 'cancelado' } }).razon.includes('cancel'),
    '«se cancela»: entrega YA, aunque la llamada siga llena');
  const p1 = D({ vacia: true, aviso: { tipo: 'pausado', pub: AH, nueva: AH + 20 * 60000 } });
  const p2 = D({ vacia: true, aviso: { tipo: 'pausado', pub: AH } });
  ok(D({ quieta: true, aviso: { tipo: 'pausado' } }).que === 'seguir' && p1.que === 'pausar' && p1.hasta === AH + 50 * 60000
    && p2.que === 'pausar' && p2.hasta === AH + RS.PAUSA_ORG_MAX_MIN * 60000 && !p1.retoma,
  '«pausa»: no sale por la llave quieta; vacía, espera hasta la hora que dijo + 30 min (o 90 sin hora)');
  const r1 = D({ vacia: true, llaveVista: true, cerrada: false });
  const r2 = D({ quieta: true, llaveVista: true, cerrada: false });
  ok(r1.que === 'pausar' && r1.retoma && r1.hasta === AH + RS.RETOMA_MAX_MIN * 60000 && r2.que === 'pausar' && r2.retoma
    && D({ vacia: true, llaveVista: false }).que === 'terminar',
  'la llave sin campeón: sale y espera 90 min a que se retome; sin llave vista, entrega como siempre');
  ok(RS.CAMPEON.test('🏆 CAMPEÓN: Inku') && RS.CAMPEON.test('1er lugar Konan') && RS.CAMPEON.test('Campeon - X')
    && !RS.CAMPEON.test('CUARTOS\nA vs B\nSEMIFINAL\nC vs D') && !RS.CAMPEON.test('『👑』REY DE LA PISTA 🏆\nA vs B'),
  'la llave con campeón se reconoce; una sin terminar no, aunque lleve 👑 o 🏆 de adorno');
  ok(RS.largoRecuperada({ seg: 3600, cortada: true }, [3700]) === 3600 && RS.largoRecuperada({ seg: 3600 }, [3640]) === 3640
    && RS.largoRecuperada({ seg: 3600 }, [9000]) === 3600 + RS.FOTO_S + 10 && RS.largoRecuperada({ seg: 3600 }, [100]) === 3600,
  'una recuperada: apagada por Railway, lo de la foto; caída sin avisar, lo que se alcanzó a escribir (sin pasarse de la foto + 70 s)');
  const B = await import('./batallas.js');
  const { cortar, duracion } = await import('./mezcla.js');
  // una noche de mentira (en segundos): Ana y Bea pelean de 100 a 340, turnos de 60 s; el host habla entre turnos;
  // Cami y Dora de 400 a 640; antes, Ana y Bea charlan un poco (20 a 40) y Eva tiene el micrófono con ruido
  const h = new B.Habla();
  const habla = (id, a, b) => { for (let ms = a * 1000; ms < b * 1000; ms += 20) h.agregar(id, ms); };
  habla('ana', 20, 24); habla('bea', 30, 33);
  habla('ana', 100, 160); habla('host', 160, 165); habla('bea', 165, 225); habla('host', 225, 228);
  habla('ana', 228, 285); habla('bea', 288, 340);
  habla('host', 345, 360);
  habla('cami', 400, 460); habla('dora', 465, 525); habla('cami', 528, 585); habla('dora', 588, 640);
  for (let t = 0; t < 700; t += 30) habla('eva', t, t + 2);
  const seg = h.segundos();
  ok(seg.ana === 4 + 60 + 57 && seg.bea === 3 + 60 + 52, 'quién habló cuánto, de los paquetes (un hueco de más de 300 ms corta)');
  const ab = B.ubicar([['ana'], ['bea']], h.t, 700);
  const cd = B.ubicar([['cami'], ['dora']], h.t, 700);
  ok(ab && ab.desde >= 90 && ab.desde <= 100 && ab.hasta >= 340 && ab.hasta <= 360, `Ana vs Bea: de ${ab && B.mmss(ab.desde)} a ${ab && B.mmss(ab.hasta)} (pelearon de 1:40 a 5:40)`);
  ok(cd && cd.desde >= 390 && cd.desde <= 400 && cd.hasta >= 640 && cd.hasta <= 660, `Cami vs Dora: de ${cd && B.mmss(cd.desde)} a ${cd && B.mmss(cd.hasta)} (de 6:40 a 10:40)`);
  ok(B.ubicar([['ana'], ['cami']], h.t, 700) === null, 'dos que nunca pelearon entre sí no dan ninguna batalla');
  ok(B.ubicar([['ana'], ['nadie']], h.t, 700) === null && B.ubicar([['ana']], h.t, 700) === null,
    'con un solo lado conocido no se puede ubicar');
  ok(B.ubicar([['ana'], ['eva']], h.t, 700) === null, 'un micrófono con ruido no arma una batalla con nadie');
  const llaves = [{ id: '1', nombre: 'COPA', rondas: [{ r: 'Cuartos', b: [
    { gano: 'Cami', lados: [[{ n: 'Cami', id: 'cami' }], [{ n: 'Dora', id: 'dora' }]] },
    { gano: 'Ana', lados: [[{ n: 'Ana', id: 'ana' }], [{ n: 'Bea', id: 'bea' }]] },
    { gano: '', lados: [[{ n: 'Fio', id: '' }], [{ n: 'Gus', id: '' }]] }] }] }];
  // 🔎 el lado sin cuenta, de la llamada: Fio y Gus no tenían id; en la llamada hablaron «𝗙𝗶𝗼 🇦🇷» y «#12 | ɢᴜꜱ» (25/11/2026)
  ok(B.normVoz('#81 | 𝗙𝗶𝗼 🇦🇷') === 'fio' && B.normVoz('ɢᴜꜱᴛᴀᴠᴏ') === 'gustavo' && B.normVoz('Sankabel HყDɾA') !== '',
    'los nombres se comparan sin el puesto, las letras de adorno, las banderas ni las tildes');
  const conVoz = JSON.parse(JSON.stringify(llaves));
  const vz = new Map([['fio1', ['𝗙𝗶𝗼 🇦🇷']], ['gus1', ['#12 | ɢᴜꜱ']], ['ana', ['Ana']]]);
  const hechos = B.completarIds(conVoz, vz);
  ok(hechos.length === 2 && conVoz[0].rondas[0].b[2].lados[0][0].id === 'fio1' && conVoz[0].rondas[0].b[2].lados[1][0].id === 'gus1',
    'un lado sin cuenta se completa con quien habló en la llamada con ese nombre  ' + JSON.stringify(hechos));
  const dudosa = JSON.parse(JSON.stringify(llaves));
  ok(!B.completarIds(dudosa, new Map([['f1', ['Fio']], ['f2', ['Fio 🇨🇱']]])).length,
    'si dos de la llamada podrían ser, no se elige ninguno');
  const ajena = [{ id: '9', rondas: [{ r: 'Final', b: [{ lados: [[{ n: 'Ana', id: 'ana' }], [{ n: 'Anabel', id: '' }]] }] }] }];
  ok(!B.completarIds(ajena, new Map([['ana', ['Ana']]])).length, 'una cuenta que ya es otro de la llave no se reusa con otro nombre');
  // ⚓ las anclas del evento y 🔁 el suplente (25/11/2026)
  const T0 = Date.parse('2026-11-24T20:00:00Z');
  const aS = (ts) => (ts - T0) / 1000;
  const va = B.ventanaAncla({ ini: T0 + 700e3, fin: T0 + 1000e3 }, aS, 3000);
  ok(va && va.desde === 100 && va.hasta === 1150, 'la ventana de una batalla: desde 10 min antes del cruce hasta 2,5 min después de quién pasó');
  ok(B.ventanaAncla({ fin: T0 + 2000e3 }, aS, 3000).desde === 500 && B.ventanaAncla(null, aS, 3000) === null
    && B.ventanaAncla({ ini: T0 + 10e3, fin: T0 + 20e3 }, aS, 3000) !== null, 'sin el cruce, 25 min antes del resultado; sin ancla, nada');
  // Ana le gana a Bea de 100 a 340 (h, arriba). La revancha: Ana vs Bea otra vez a las 1600, pero Bea no vino y rapeó Juli
  const hs = new B.Habla();
  const hb = (id, a, b) => { for (let ms = a * 1000; ms < b * 1000; ms += 20) hs.agregar(id, ms); };
  hb('ana', 100, 160); hb('bea', 165, 225); hb('ana', 228, 285); hb('bea', 288, 340);
  hb('ana', 1600, 1660); hb('juli', 1665, 1725); hb('ana', 1728, 1785); hb('juli', 1788, 1840);
  for (const [a, z] of [[90, 100], [350, 360], [1590, 1600], [1850, 1860], [2500, 2510]]) hb('host', a, z);
  const rev = [{ id: '7', nombre: 'COPA', rondas: [{ r: 'Final', b: [{ ancla: { ini: T0 + 1650e3, fin: T0 + 1870e3 },
    lados: [[{ n: 'Ana', id: 'ana' }], [{ n: 'Bea', id: 'bea' }]] }] }] }];
  const ur = B.ubicarTodas(rev, hs.t, 2600, aS);
  ok(ur.length === 1 && ur[0].desde >= 1580 && ur[0].hasta <= 1900 && ur[0].suplente && ur[0].suplente.id === 'juli',
    `con ancla, la final se busca en su ventana (no donde Ana y Bea pelearon antes), y Bea —que sí estaba en la llave y rapeó esa noche— la jugó un suplente: ${ur[0] && B.mmss(ur[0].desde)}–${ur[0] && B.mmss(ur[0].hasta)} ${JSON.stringify(ur[0] && ur[0].suplente)}`);
  const rev2 = [{ id: '8', rondas: [{ r: 'Final', b: [{ ancla: { ini: T0 + 1650e3, fin: T0 + 1870e3 },
    lados: [[{ n: 'Ana', id: 'ana' }], [{ n: 'Cata', id: '' }]] }] }] }];
  const us = B.ubicarTodas(rev2, hs.t, 2600, aS);
  ok(us.length === 1 && us[0].suplente && us[0].suplente.id === 'juli' && us[0].personas[1][0].suplente,
    'el suplente: Cata (de la llave) no habló y Juli rapeó turnándose con Ana adentro de la ventana: entró Juli  ' + JSON.stringify(us[0] && us[0].suplente));
  // 🔁🔤 WOF, 25/11/2026 («0 de 10»): un 4x4, el mismo nombre escrito dos veces, y el presentador de un evento corto
  const h5 = new B.Habla();
  const h5b = (id, a, b) => { for (let ms = a * 1000; ms < b * 1000; ms += 20) h5.agregar(id, ms); };
  for (let t = 100; t < 240; t += 20) { h5b('cris', t, t + 9); h5b('masi', t + 10, t + 19); }
  ok(!!B.ubicar([['cris'], ['masi']], h5.t, 1200), 'un 4x4 (turnos de 10 s que se alternan) es una batalla, aunque nadie junte 12 s en 20');
  for (let t = 400; t < 520; t += 8) { h5b('ana', t, t + 3); h5b('bea', t + 4, t + 7); }
  ok(B.ubicar([['ana'], ['bea']], h5.t, 1200) === null, 'una charla de a frases cortas no lo es');
  const dosNombres = [{ id: '5', rondas: [{ r: 'Octavos', b: [{ lados: [[{ n: 'Masino', id: 'masi' }], [{ n: 'Gus', id: 'gus' }]] }] },
    { r: 'Cuartos', b: [{ lados: [[{ n: 'CrisZJ', id: 'cris' }], [{ n: 'Massino', id: '' }]] }] }] }];
  const hd = B.completarIds(dosNombres, new Map());
  ok(hd.length === 1 && dosNombres[0].rondas[1].b[0].lados[1][0].id === 'masi'
    && !B.completarDeLlave([{ id: '6', rondas: [{ r: 'F', b: [{ lados: [[{ n: 'Masino', id: 'masi' }], [{ n: 'Marino', id: '' }]] }] }] }]).length,
    'en la misma llave, «Massino» sin cuenta es «Masino» (con cuenta en octavos); en la misma batalla, no');
  // un evento de 20 min: las ventanas de las anclas lo cubren entero, pero el que habla en todos los minutos es el presentador
  for (let m = 0; m < 20; m++) h5b('host', m * 60 + 50, m * 60 + 58);
  const largas = [{ desde: 0, hasta: 1200 }, { desde: 60, hasta: 1200 }, { desde: 100, hasta: 1150 }];
  const fj = B.fijosDe(largas, h5.t, 1200);
  ok(fj.has('host') && !fj.has('cris') && !fj.has('masi'), `en un evento corto, fijo es sólo el presentador (${[...fj].join(', ')})`);
  // Mayeuti no tiene cuenta: en cuartos (con ancla) rapea «may» con Player; en octavos (sin ancla), la misma voz con Tmax
  const h6 = new B.Habla();
  const h6b = (id, a, b) => { for (let ms = a * 1000; ms < b * 1000; ms += 20) h6.agregar(id, ms); };
  h6b('tmax', 30, 90); h6b('may', 95, 155); h6b('tmax', 158, 215); h6b('may', 218, 270);
  h6b('pla', 700, 760); h6b('may', 765, 825); h6b('pla', 828, 885); h6b('may', 888, 940);
  for (let m = 0; m < 20; m++) h6b('host', m * 60 + 50, m * 60 + 58);
  const wof = [{ id: '4', rondas: [{ r: 'Octavos', b: [{ lados: [[{ n: 'Tmax', id: 'tmax' }], [{ n: 'Mayeuti', id: '' }]] }] },
    { r: 'Cuartos', b: [{ ancla: { ini: T0 + 690e3 }, lados: [[{ n: 'Mayeuti', id: '' }], [{ n: 'Player', id: 'pla' }]] }] }] }];
  const uw = B.ubicarTodas(wof, h6.t, 1200, aS);
  ok(uw.length === 2 && uw.every((b) => b.suplente && b.suplente.id === 'may') && uw[0].r === 'Octavos' && uw.porVoz.length === 1,
    `un nombre sin cuenta resuelto en su batalla con ancla rapea con esa voz en toda la llave: ${uw.map((b) => b.r + ' ' + B.mmss(b.desde)).join(', ')}`);
  const norm = B.ubicarTodas([{ id: '10', rondas: [{ r: 'Cuartos', b: [{ ancla: { ini: T0 + 150e3, fin: T0 + 360e3 },
    lados: [[{ n: 'Ana', id: 'ana' }], [{ n: 'Bea', id: 'bea' }]] }] }] }], hs.t, 2600, aS);
  ok(norm.length === 1 && !norm[0].suplente && norm[0].desde < 120, 'una batalla normal con ancla (rapearon los dos de la llave) no inventa suplente');
  ok(!B.ubicarTodas([{ id: '9', rondas: [{ r: 'Final', b: [{ lados: [[{ n: 'Ana', id: 'ana' }], [{ n: 'Cata', id: '' }]] }] }] }], hs.t, 2600, aS).length,
    'sin ancla no se busca suplente (en toda la noche cualquiera que rapee con Ana sería «su rival»)');
  ok(B.fijosDe([{ desde: 80, hasta: 370 }, { desde: 1580, hasta: 1870 }, { desde: 2490, hasta: 2520 }], hs.t).has('host')
    && !B.fijosDe([{ desde: 80, hasta: 370 }, { desde: 1580, hasta: 1870 }, { desde: 2490, hasta: 2520 }], hs.t).has('juli'),
  'quien habla en casi todas las batallas (el presentador) nunca es suplente');
  const sinU = B.sinUbicar(llaves, B.ubicarTodas(llaves, h.t, 700), h.t);
  ok(sinU.length === 1 && sinU[0].nombres.join(' vs ') === 'Fio vs Gus' && sinU[0].por.includes('Fio') && sinU[0].por.includes('Gus'),
    'lo que no se ubicó dice por qué: ' + JSON.stringify(sinU));
  const todas = B.ubicarTodas(llaves, h.t, 700);
  ok(todas.length === 2 && todas[0].nombres.join() === 'Ana,Bea' && todas[1].nombres.join() === 'Cami,Dora',
    'todas las de la llave que se pueden ubicar, en el orden en que se jugaron (no el de la llave)');
  // un MC que gana y sigue: Ana le gana a Bea (100 a 340) y pelea con Cami enseguida (360 a 600, abre Ana)
  const h2 = new B.Habla();
  const habla2 = (id, a, b) => { for (let ms = a * 1000; ms < b * 1000; ms += 20) h2.agregar(id, ms); };
  habla2('ana', 100, 160); habla2('bea', 165, 225); habla2('ana', 228, 285); habla2('bea', 288, 340); habla2('host', 342, 358);
  habla2('ana', 360, 420); habla2('cami', 425, 485); habla2('ana', 488, 545); habla2('cami', 548, 600);
  const dos = B.ubicarTodas([{ id: '2', rondas: [{ r: 'Octavos', b: [{ lados: [[{ n: 'Ana', id: 'ana' }], [{ n: 'Bea', id: 'bea' }]] }] },
    { r: 'Cuartos', b: [{ lados: [[{ n: 'Ana', id: 'ana' }], [{ n: 'Cami', id: 'cami' }]] }] }] }], h2.t, 700);
  ok(dos.length === 2 && dos[0].hasta <= dos[1].desde && dos[0].hasta >= 330 && dos[0].hasta <= 370 && dos[1].desde >= 330
    && dos[1].desde <= 370 && dos[0].desde <= 100 && dos[1].hasta >= 600,
  `un MC que pelea dos seguidas: no se pisan y el corte cae entre las dos (${dos.map((b) => B.mmss(b.desde) + '–' + B.mmss(b.hasta)).join(', ')})`);
  // 🪜 las rondas en orden (FFA, 21/11/2026): LRS y Colesito, rivales en octavos (un triple con turnos cortos) y
  // compañeros en cuartos (un 2v2 donde rapean seguidos), rapean más en cuartos: buscados por separado, los octavos
  // «se encontraban» en los cuartos
  const h4 = new B.Habla();
  const habla4 = (id, a, b) => { for (let ms = a * 1000; ms < b * 1000; ms += 20) h4.agregar(id, ms); };
  habla4('thaniel', 100, 135); habla4('lrs', 138, 173); habla4('cole', 176, 211);
  habla4('xavi', 300, 360); habla4('yago', 365, 425);
  habla4('inhuman', 450, 510); habla4('agente', 515, 575); habla4('cole', 580, 640); habla4('lrs', 645, 705);
  const Y = (n, id) => ({ n, id });
  const ffa = [{ id: '3', nombre: 'FFA', rondas: [
    { r: 'Octavos', b: [{ lados: [[Y('Thaniel', 'thaniel')], [Y('LRS', 'lrs')], [Y('Colesito', 'cole')]] },
      { lados: [[Y('Xavi', 'xavi')], [Y('Yago', 'yago')]] }] },
    { r: 'Cuartos', b: [{ lados: [[Y('INHUMAN', 'inhuman'), Y('Agente sombra', 'agente')], [Y('Colesito', 'cole'), Y('LRS', 'lrs')]] }] }] }];
  const suelta = B.ubicar([['thaniel'], ['lrs'], ['cole']], h4.t, 800), cuartos4 = B.ubicar([['inhuman', 'agente'], ['cole', 'lrs']], h4.t, 800);
  ok(suelta && cuartos4 && suelta.desde > cuartos4.desde, `el caso se reproduce: buscados por separado, los octavos caen en `
    + `${suelta && B.mmss(suelta.desde)}, después de los cuartos (${cuartos4 && B.mmss(cuartos4.desde)})`);
  const orden = B.ubicarTodas(ffa, h4.t, 800);
  const oct = orden.find((b) => b.nombres[0] === 'Thaniel'), cua = orden.find((b) => b.r === 'Cuartos');
  ok(orden.length === 3 && oct && cua && oct.desde <= 100 && oct.hasta >= 211 && oct.hasta <= cua.desde && !oct.corta && !cua.corta,
    `en la llave van en orden: octavos de ${oct && B.mmss(oct.desde)} a ${oct && B.mmss(oct.hasta)} y recién después los cuartos (${cua && B.mmss(cua.desde)})`);
  ok(orden.map((b) => b.r).join() === 'Octavos,Octavos,Cuartos', 'y la lista sale en ese orden: ' + orden.map((b) => b.r + ' ' + B.mmss(b.desde)).join(', '));
  ok(B.ordenRondas([{ r: 'Final' }, { r: 'Semifinal' }, { r: 'Cuartos de final' }]).join() === '5,4,3'
    && B.ordenRondas([{ r: 'Ronda A' }, { r: 'Ronda B' }]).join() === '0,1',
  'el orden de las rondas sale del nombre (aunque vengan al revés); si no se reconocen, de cómo vienen');
  // ✂️ menos de `MIN_CLIP_S`: no se entrega, y la lista lo dice
  const todasLasDeHoy = [todas, dos, orden].flat();
  ok(todasLasDeHoy.every((b) => b.hasta >= b.desde && b.corta === (b.hasta - b.desde < B.MIN_CLIP_S)),
    'ningún tramo termina antes de empezar, y se marca «corta» justo el que dura menos de ' + B.MIN_CLIP_S + ' s');
  const vacia = { r: 'Octavos', nombres: ['Status', 'SULTAN', 'Paria'], desde: 3552, hasta: 3552, corta: true };
  ok(B.lineaBatalla(vacia) === '`59:12` Octavos · Status vs SULTAN vs Paria · _sin audio: quedó de 0 s_'
    && B.lineaBatalla({ ...vacia, hasta: 3700, corta: false }) === '`59:12` Octavos · Status vs SULTAN vs Paria'
    && B.lineaBatalla({ ...vacia, hasta: 3700, corta: false, sinAudio: 'pesa 12.0 MB y el canal acepta 10' })
      === '`59:12` Octavos · Status vs SULTAN vs Paria · _sin audio: pesa 12.0 MB y el canal acepta 10_',
  'en la lista, la que no lleva audio dice por qué: ' + B.lineaBatalla(vacia));
  // 🎭 el guion: quién tiene el turno, el rival que contesta, el público y el presentador
  const h3 = new B.Habla();
  const habla3 = (id, a, b, respira = 0) => {
    for (let ms = a * 1000; ms < b * 1000; ms += 20) if (!respira || (ms / 1000 - a) % 4 < 4 - respira) h3.agregar(id, ms);
  };
  habla3('ana', 1000, 1060, 0.6);           // Ana rapea un minuto, respirando cada 4 s
  habla3('bea', 1020, 1021.2);              // Bea le contesta en el medio: no es su turno
  habla3('host', 1061, 1070);               // el presentador: «¡tiempo! turno de Bea»
  habla3('bea', 1072, 1130, 0.6);           // Bea rapea
  habla3('cami', 1080, 1081); habla3('dora', 1080.5, 1082); habla3('eva', 1081, 1081.8);   // tres gritan juntos
  habla3('cami', 1100, 1101);               // uno solo, más tarde
  const g3 = B.guion({ desde: 995, hasta: 1135, lados: [['ana'], ['bea']], nombres: ['Ana', 'Bea'] }, h3.t);
  const tu = g3.turnos.map((t) => `${t.lado}:${Math.round(t.i)}-${Math.round(t.f)}`).join(' ');
  ok(g3.turnos.length === 2 && g3.turnos[0].lado === 0 && Math.abs(g3.turnos[0].i - 5) < 0.5 && Math.abs(g3.turnos[0].f - 65) < 0.8
    && g3.turnos[1].lado === 1 && Math.abs(g3.turnos[1].i - 77) < 0.5 && Math.abs(g3.turnos[1].f - 135) < 0.8,
  `dos turnos, uno por lado, con las respiraciones adentro (${tu})`);
  ok(g3.voz[1].some(([a]) => Math.abs(a - 25) < 0.5) && !g3.turnos.some((t) => t.lado === 1 && t.i < 70),
    'lo que el rival dice en el turno del otro queda en su voz, pero no le roba el turno');
  ok(g3.publico.length === 2 && g3.publico[0].n === 3 && Math.abs(g3.publico[0].t - 85) < 0.2 && g3.publico[1].n === 1,
    `el público: tres que gritan juntos son una reacción de 3, y el de después otra (${JSON.stringify(g3.publico)})`);
  ok(g3.otros.length === 1 && Math.abs(g3.otros[0][0] - 66) < 0.2 && Math.abs(g3.otros[0][1] - 75) < 0.2,
    'el que habla largo sin pelear es el presentador: no es turno ni reacción');
  ok(B.resumenGuion(g3) === 'turnos Ana 1 · Bea 1 · 2 reacciones del público · presentador 9 s', 'el resumen del log: ' + B.resumenGuion(g3));
  // 🎵 el beat (01/12/2026): los paquetes del bot de música, aparte de `habla`. Suena de 1040 a 1132 (con un corte de 1 s
  // al cambiar de pista) y antes, de 1000 a 1010, una canción de fondo que el motor descarta (nadie rapea)
  const mus = new B.Habla();
  for (let ms = 1000e3; ms < 1010e3; ms += 20) mus.agregar('jockie', ms);
  for (let ms = 1040e3; ms < 1132e3; ms += 20) if (ms < 1090e3 || ms >= 1091e3) mus.agregar('jockie', ms);
  const g3m = B.guion({ desde: 995, hasta: 1135, lados: [['ana'], ['bea']], nombres: ['Ana', 'Bea'] }, h3.t, mus.t);
  ok(JSON.stringify(g3m.musica) === '[[5,15],[45,137]]' && JSON.stringify(g3m.turnos) === JSON.stringify(g3.turnos),
    `el guion trae cuándo sonó el beat, en segundos del clip, sin tocar los turnos (${JSON.stringify(g3m.musica)})`);
  ok(!('musica' in g3) && B.resumenGuion(g3m).endsWith(' · beat 102 s') && JSON.stringify(B.musicaDe(mus.t, 1200, 1300)) === '[]',
    'sin el bot de música, el guion queda como antes; con él, el log dice cuánto beat hubo');
  // 👥 un 2vs2: cada turno dice quién de la pareja rapeó (el short hace brillar a ese, no al equipo entero)
  const h2v2 = new B.Habla();
  const habla2v2 = (id, a, b) => { for (let ms = a * 1000; ms < b * 1000; ms += 20) h2v2.agregar(id, ms); };
  habla2v2('ana', 2000, 2012); habla2v2('cami', 2013, 2025); habla2v2('bea', 2026, 2038); habla2v2('dora', 2039, 2051);
  const g4 = B.guion({ desde: 1995, hasta: 2055, lados: [['ana', 'bea'], ['cami', 'dora']], nombres: ['Ana + Bea', 'Cami + Dora'],
    personas: [[{ n: 'Ana', id: 'ana' }, { n: 'Bea', id: 'bea' }], [{ n: 'Cami', id: 'cami' }, { n: 'Dora', id: 'dora' }]] }, h2v2.t);
  const quien = g4.turnos.map((t) => g4.personas[t.lado][t.quien].n).join(' ');
  ok(g4.v === 2 && quien === 'Ana Cami Bea Dora' && g4.personas[0][1].voz.length === 1,
    `2vs2: el turno sabe quién de la pareja rapeó (${quien})`);
  ok(B.mmss(65) === '1:05' && B.mmss(3725) === '1:02:05' && B.nombreClip({ r: 'Cuartos', nombres: ['Ánà 🇦🇷', 'Bea + Ñoño'] })
    === 'cuartos-ana-vs-bea-nono.ogg', 'los minutos y el nombre del archivo, sin tildes ni símbolos');
  // el corte, con ffmpeg de verdad sobre 12 s de audio
  const src = path.join(dir, 'corte_src.ogg'), sal = path.join(dir, 'corte_sal.ogg');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=440:d=12', '-c:a', 'libopus', '-b:a', '64k', src]);
  await cortar(src, 3, 8, sal);
  const d = duracion(sal);
  ok(Math.abs(d - 5) < 0.3, `cortar(): de 3 a 8 s da ${d.toFixed(2)} s, sin volver a codificar`);
  // ✂️ la espera del final: la mezcla se corta desde 0 hasta donde se vació la llamada (así lo hace `entregar()`)
  const sin = path.join(dir, 'sin_cola.ogg');
  await cortar(src, 0, 9, sin);
  ok(Math.abs(duracion(sin) - 9) < 0.3, `sin la espera del final: de 12 s quedan ${duracion(sin).toFixed(2)}`);
}

// ── 🔁 lo del 06/12/2026 (Dlx, P1/P3/P6/P10): la palabra que vuelve, todos los nombres, el suplente que no era, los que
// rapean sin estar en la llave, la voz por energía ──
console.log('\n🔁 turnos, nombres y suplentes (06/12/2026)\n');
{
  const B = await import('./batallas.js');
  const H = () => { const h = new B.Habla(); return { h, ag: (id, a, z, f = () => true) => { for (let ms = a * 1000; ms < z * 1000; ms += 20) if (f(ms / 1000)) h.agregar(id, ms); } }; };
  const respira = (a) => (t) => (t - a) % 4 < 3.4;       // rapea 3,4 s y respira 0,6 (huecos de más de 300 ms)
  const tt = (g) => g.turnos.map((t) => `${t.lado}:${Math.round(t.i)}-${Math.round(t.f)}`).join(' ');
  // los turnos contra lo esperado («lado:i-f …»), con 1 s de tolerancia (la última respiración corre el final)
  const como = (g, esp) => { const e = esp.split(' ').map((x) => x.split(/[:-]/).map(Number)); return g.turnos.length === e.length
    && g.turnos.every((t, k) => t.lado === e[k][0] && Math.abs(t.i - e[k][1]) <= 1 && Math.abs(t.f - e[k][2]) <= 1); };
  // la palabra vuelve: el bloque de A (0-120) cortado por un turno de B (30-60) recupera 60-120
  {
    const { h, ag } = H();
    ag('a', 0, 120, respira(0)); ag('b', 30, 60, respira(30));
    const g = B.guion({ desde: 0, hasta: 120, lados: [['a'], ['b']], nombres: ['A', 'B'] }, h.t);
    ok(como(g, '0:0-30 1:30-60 0:60-120'), `un turno de B adentro del de A: A vuelve a tener la palabra de 60 a 120 (${tt(g)})`);
  }
  // una interrupción corta del rival (7 s a ráfagas, 1 s sí y 0,8 no) adentro de un turno denso no le roba la palabra
  {
    const { h, ag } = H();
    ag('ana', 0, 60, respira(0)); ag('bea', 20, 27, (t) => (t - 20) % 1.8 < 1.0); ag('bea', 62, 120, respira(62));
    const g = B.guion({ desde: 0, hasta: 125, lados: [['ana'], ['bea']], nombres: ['Ana', 'Bea'] }, h.t);
    ok(como(g, '0:0-60 1:62-120'), `Bea contesta 7 s a ráfagas en el turno de Ana: Ana 0-60 entero, Bea 62-120 (${tt(g)})`);
  }
  // el micrófono abierto (Kourier, ACADEMIA DE RAP 05/12): B transmite 0-120 sin parar y A rapea 20-40 y 60-80 → se alternan
  {
    const { h, ag } = H();
    ag('b', 0, 120); ag('a', 20, 40, respira(20)); ag('a', 60, 80, respira(60));
    const g = B.guion({ desde: 0, hasta: 120, lados: [['a'], ['b']], nombres: ['A', 'B'] }, h.t);
    ok(como(g, '1:0-20 0:20-40 1:40-60 0:60-80 1:80-120') && g.lados[1].abierto === true && !g.lados[0].abierto
      && g.personas[1][0].abierto === true, `con el micrófono de B abierto, los turnos se alternan y su lado va «abierto» (${tt(g)})`);
  }
  // el cambio de turno de siempre (el que sale sigue hablando un poco): el corte, donde arranca el que entra
  {
    const { h, ag } = H();
    ag('a', 0, 60, respira(0)); ag('b', 55, 120, respira(55));
    const g = B.guion({ desde: 0, hasta: 120, lados: [['a'], ['b']], nombres: ['A', 'B'] }, h.t);
    ok(como(g, '0:0-55 1:55-120'), `dos turnos que se pisan al cambiar: A hasta que entra B, como antes (${tt(g)})`);
  }
  // 👥 todos los nombres: «Gus + BTRX + xclu» con xclu sin cuenta queda entero, en el orden de la llave, con id ''
  {
    const { h, ag } = H();
    ag('ana', 100, 160, respira(100)); ag('gus', 165, 225, respira(165)); ag('ana', 228, 285, respira(228)); ag('btrx', 288, 340, respira(288));
    const ll = [{ id: '1', nombre: 'COPA', rondas: [{ r: 'Final', b: [{ gano: 'gus 🇺🇾, Bootrax🇵🇪, xclu🇮🇴',
      lados: [[{ n: 'Ana', id: 'ana' }], [{ n: 'Gus', id: 'gus' }, { n: 'BTRX', id: 'btrx' }, { n: 'xclu', id: '' }]] }] }] }];
    const r = B.armarBatallas({ llaves: ll, habla: h.t, seg: 400, voces: new Map([['btrx', ['#28 | Bootrax Humilde']]]) });
    const b = r.bs[0];
    ok(b && b.personas[1].map((p) => p.n + ':' + p.id).join(',') === 'Gus:gus,BTRX:btrx,xclu:' && b.guion.lados[1].ids.join(',') === 'gus,btrx,'
      && b.guion.personas[1].length === 3 && b.guion.personas[1][2].n === 'xclu',
    `el lado de tres con uno sin cuenta llega entero a personas y al guion (${b && JSON.stringify(b.personas[1])})`);
    ok(b && JSON.stringify(b.gano_lados) === '[1]', `quién ganó, como lado: «gus, Bootrax, xclu» es el lado 1 (Bootrax, por su nombre en la llamada) (${b && JSON.stringify(b.gano_lados)})`);
  }
  // 🏆 el ganador con los nombres de Discord (FFA, 01/12 y 05/12): Park-Ji Sung es la cuenta de Oasis, Soul es MAGIC SOUL LIL
  {
    const voces = new Map([['oa', ['#1 | DDA | Park-Ji Sung', 'fullylo4ded']], ['ma', ['MAGIC SOUL LIL', 'soul011294']], ['pr', ['#31 | za', 'hypp']]]);
    const b1 = { gano: 'Park-Ji Sung🇰🇷, abyssus  🇨🇦', nombres: ['Oasis + Abyssus', 'Geoka'], personas: [[{ n: 'Oasis', id: 'oa' }, { n: 'Abyssus', id: 'ab' }], [{ n: 'Geoka', id: 'ge' }]] };
    const b2 = { gano: 'Soul🇲🇽', nombres: ['Drexx + NXUZ', 'Magic'], personas: [[{ n: 'Drexx', id: 'dr' }, { n: 'NXUZ', id: 'nx' }], [{ n: 'Magic', id: 'ma' }]] };
    const b3 = { gano: 'za🇺🇸', nombres: ['Valen', 'Paria', 'Provenza'], personas: [[{ n: 'Valen', id: 'va' }], [{ n: 'Paria', id: 'pa' }], [{ n: 'Provenza', id: 'pr' }]] };
    const b4 = { gano: 'BLACK DMON 🇪🇨', nombres: ['Lilñaño', 'Lord Viruzz'], personas: [[{ n: 'Lilñaño', id: 'li' }], [{ n: 'Lord Viruzz', id: 'lo' }]] };
    const b5 = { gano: '<@ge>', nombres: ['Oasis', 'Geoka'], personas: [[{ n: 'Oasis', id: 'oa' }], [{ n: 'Geoka', id: 'ge' }]] };
    const r = [b1, b2, b3, b4].map((b) => JSON.stringify(B.ganoLados(b, voces))).join(' ');
    ok(r === '[0] [1] [2] null', `«gano» al lado: Park-Ji Sung → Oasis, Soul → Magic, za → Provenza; «BLACK DMON» no se sabe (${r})`);
    ok(B.ganoLados({ ...b5, gano: '<@123456>' }, voces) === null && JSON.stringify(B.ganoLados({ ...b5, personas: [[{ n: 'Oasis', id: '111111' }], [{ n: 'Geoka', id: '222222' }]], gano: 'gana <@222222>' }, voces)) === '[1]',
      'una mención de Discord en «gano» va por la cuenta');
  }
  // 🔇 la cuenta de la llave que no habló: se suelta y se busca por nombre en la llamada (Snow, HEINEKEN FREE 05/12)
  {
    const { h, ag } = H();
    ag('cyk', 100, 160, respira(100)); ag('snow2', 165, 225, respira(165)); ag('cyk', 228, 285, respira(228)); ag('snow2', 288, 340, respira(288));
    const ll = [{ id: '2', rondas: [{ r: 'Octavos', b: [{ lados: [[{ n: 'CyK', id: 'cyk' }], [{ n: 'Snow', id: 'padron-snow' }]] },
      { lados: [[{ n: 'Marcos', id: 'padron-marcos' }], [{ n: 'CyK', id: 'cyk' }]] }] }] }];
    const voces = new Map([['cyk', ['CyK']], ['snow2', ['Snow', 'akasnowwgz']]]);
    const r = B.armarBatallas({ llaves: ll, habla: h.t, seg: 400, voces });
    const b = r.bs[0];
    ok(r.soltados.length === 2 && b && b.personas[1][0].id === 'snow2' && b.personas[1][0].id_llave === 'padron-snow'
      && /cuenta de Snow en la llave no habló: es Snow/.test(B.filaBatalla(b).nota || ''),
    `la cuenta callada de Snow se suelta y se encuentra a Snow en la llamada, con la nota (${b && JSON.stringify(b.personas[1])})`);
    ok(r.faltan.length === 1 && r.faltan[0].por === 'no habló en la grabación: Marcos',
      `la que no encuentra a nadie sigue diciendo «no habló en la grabación» (${JSON.stringify(r.faltan)})`);
  }
  // 🔁🚫 el suplente que no era
  {
    const T0 = Date.parse('2026-12-05T20:00:00Z');
    const aS = (ts) => (ts - T0) / 1000;
    const mus = new B.Habla();
    for (let ms = 1500e3; ms < 2600e3; ms += 20) mus.agregar('bot', ms);
    const ancla = (a, z) => ({ ini: T0 + a * 1000, fin: T0 + z * 1000 });
    // Ana pelea con quien entre por Cata; el que rapea con ella es «juli», con turnos encima del beat
    const base = () => { const { h, ag } = H(); ag('ana', 1600, 1660, respira(1600)); ag('juli', 1665, 1725, respira(1665)); ag('ana', 1728, 1785, respira(1728)); ag('juli', 1788, 1840, respira(1788)); return { h, ag }; };
    const sup = (h, ll, op = {}) => B.ubicarTodas(ll, h.t, 2600, aS, { musica: mus.t, ...op });
    const una = (lados, a = 1650, z = 1870) => [{ id: '9', rondas: [{ r: 'Final', b: [{ ancla: ancla(a, z), lados }] }] }];
    const lados = [[{ n: 'Ana', id: 'ana' }], [{ n: 'Cata', id: '' }]];
    {
      const { h } = base();
      const u = sup(h, una(lados));
      ok(u.length === 1 && u[0].suplente && u[0].suplente.id === 'juli', 'el suplente de verdad (rapea turnándose y encima del beat) sigue entrando');
    }
    {
      // el micrófono abierto de «jesus» (venía de la batalla anterior) cubre toda la ventana: no es suplente (ACADEMIA, 05/12)
      const { h, ag } = H();
      ag('ana', 1600, 1660, respira(1600)); ag('ana', 1728, 1785, respira(1728)); ag('jesus', 1500, 1900);
      const u = sup(h, una(lados));
      ok(!u.length, 'un micrófono abierto que «se turna» con Ana no es suplente: la batalla no sale');
    }
    {
      // sin un solo turno encima del beat (habla con Ana antes de que suene): no es suplente
      const { h, ag } = H();
      ag('ana', 1300, 1360, respira(1300)); ag('juli', 1365, 1425, respira(1365)); ag('ana', 1428, 1485, respira(1428)); ag('juli', 1488, 1540, respira(1488));
      const u = sup(h, una(lados, 1350, 1560));
      ok(!u.length, 'sin turnos encima del beat (en una grabación con bot de música) no hay suplente');
    }
    {
      // la misma cuenta no entra por dos lados distintos de la misma llave (Colesito por Oasis y por Snow, 05/12)
      const { h, ag } = base();
      ag('beto', 2100, 2160, respira(2100)); ag('juli', 2165, 2225, respira(2165)); ag('beto', 2228, 2285, respira(2228)); ag('juli', 2288, 2340, respira(2288));
      const ll = [{ id: '9', rondas: [{ r: 'Octavos', b: [{ ancla: ancla(1650, 1870), lados }, { ancla: ancla(2150, 2370), lados: [[{ n: 'Beto', id: 'beto' }], [{ n: 'Dani', id: '' }]] }] }] }];
      const u = sup(h, ll);
      ok(u.length === 1 && u[0].nombres[1] === 'Cata' && u[0].suplente.id === 'juli', `juli entra por Cata; por Dani, en la misma llave, ya no (${u.map((b) => b.nombres.join(' vs ')).join(', ')})`);
    }
    {
      // la cuenta que la llave le da a OTRO (Makmah rapeando por «Dios» en ACADEMIA, 05/12): no es suplente
      const { h } = base();
      const ll = [{ id: '9', rondas: [{ r: 'Octavos', b: [{ ancla: ancla(1650, 1870), lados }, { lados: [[{ n: 'Juli', id: 'juli' }], [{ n: 'Zoe', id: 'zoe' }]] }] }] }];
      ok(!sup(h, ll).some((b) => b.suplente), 'la cuenta que en la llave es de otro nombre no entra como suplente');
    }
    {
      // una batalla con suplente de menos de SUPLENTE_MIN_S (53 s en HEINEKEN FREE) no sale
      const { h, ag } = H();
      ag('ana', 1600, 1630, respira(1600)); ag('juli', 1632, 1662, respira(1632));
      ok(B.SUPLENTE_MIN_S === 90 && !sup(h, una(lados, 1620, 1680)).length, 'un «suplente» de una batalla de menos de 90 s no sale');
    }
  }
  // 🕵️ los que rapean sin estar en la llave: la final de HEINEKEN FREE, «zafeyn vs Oasis», era una rueda de cuatro
  {
    const { h, ag } = H();
    const mus = new B.Habla();
    for (let ms = 30e3; ms < 290e3; ms += 20) mus.agregar('bot', ms);
    const orden = ['zaf', 'oas', 'aby', 'sno'];
    for (let v = 0; v < 4; v++) orden.forEach((id, k) => ag(id, 50 + v * 56 + k * 14, 50 + v * 56 + k * 14 + 12, respira(50 + v * 56 + k * 14)));
    ag('host', 10, 40); ag('host', 280, 300);
    for (let t = 60; t < 280; t += 23) ag('publico', t, t + 1.5);
    const b = { desde: 0, hasta: 300, ids: ['zaf', 'oas'], lados: [['zaf'], ['oas']], nombres: ['zafeyn', 'Oasis'], personas: [[{ n: 'zafeyn', id: 'zaf' }], [{ n: 'Oasis', id: 'oas' }]] };
    const g = B.guion(b, h.t, mus.t);
    const d = B.detectados(b, g, h.t, new Set(['host']), new Map([['aby', ['#8 | DDA | Abyssus']], ['sno', ['Snow']]]));
    ok(d.map((x) => x.n).sort().join(',') === '#8 | DDA | Abyssus,Snow' && d.every((x) => x.turnos.length === 4),
      `en la rueda de cuatro salen Abyssus y Snow, con sus cuatro turnos; el presentador y el público no (${d.map((x) => x.n + ' ' + x.turnos.length).join(', ')})`);
    const g2 = B.guion({ ...b }, h.t, null);
    ok(!B.detectados(b, g2, h.t).length, 'sin beat no se detecta a nadie (no hay con qué separar un rapero de una charla)');
  }
  // 📛 dos clips con el mismo nombre (las dos finales de DESGRACIAS EN TOKYO VOL 36)
  {
    const f = { r: 'Final', nombres: ['Eze + Abyssus', 'Gus + Zafeyn'] };
    const n = B.nombresClips([f, { r: 'Cuartos', nombres: ['A', 'B'] }, f, f]);
    ok(n[0] === 'final-eze-abyssus-vs-gus-zafeyn.ogg' && n[2] === 'final-eze-abyssus-vs-gus-zafeyn-2.ogg' && n[3] === 'final-eze-abyssus-vs-gus-zafeyn-3.ogg',
      `el nombre que se repite lleva -2, -3 (${n.join(', ')})`);
  }
  // 🕰️ la hora de reloj, con una pausa de 10 min a los 30 min de grabación
  {
    const ini = Date.parse('2026-12-05T21:00:00Z');
    ok(B.relojDe(600, ini, [[1800e3, 600e3]]) === ini + 600e3 && B.relojDe(2400, ini, [[1800e3, 600e3]]) === ini + 3000e3,
      'antes de la pausa, inicio + segundos; después, más lo que estuvo afuera');
  }
  // 🎤 los fijos por batallas: la mitad, y en dos como mínimo
  {
    const { h, ag } = H();
    const bs = [0, 1, 2, 3].map((k) => ({ desde: k * 400, hasta: k * 400 + 300, ids: ['a' + k, 'b' + k] }));
    for (const b of bs) ag('host', b.desde + 5, b.desde + 20);
    ag('charla', 10, 30);
    const f = B.fijosEnBatallas(bs, h.t);
    ok(f.has('host') && !f.has('charla') && !B.fijosEnBatallas(bs.slice(0, 2), (() => { const x = H(); x.ag('uno', 5, 20); return x.h.t; })()).size,
      'fijo es quien habla en la mitad de las batallas (y en dos como mínimo)');
  }
  // 🔊 la voz por energía, sobre el RMS: ruido a −45 dB todo el tiempo y rap a −20 dB de 60 a 120 → sólo 60-120
  {
    const paso = B.ENERGIA_PASO_S, n = Math.round(180 / paso);
    const rms = new Float32Array(n);
    for (let j = 0; j < n; j++) { const t = j * paso; rms[j] = t >= 60 && t < 120 ? (t % 4 < 3.4 ? -20 + 4 * Math.sin(j) : -45) : -45 + Math.sin(j * 7); }
    const e = B.vozEnergia(rms, [[0, 180]]);
    const s = e.tramos.reduce((x, [a, z]) => x + z - a, 0);
    ok(e.tramos.length && e.tramos[0][0] >= 59.5 && e.tramos[e.tramos.length - 1][1] <= 120.5 && s > 45,
      `con ruido de fondo, la voz por energía es sólo el rap (${e.tramos.length} tramos, ${s.toFixed(1)} s, piso ${e.piso} dB, umbral ${e.umbral} dB)`);
    const ruido = new Float32Array(n).map((_, j) => -45 + Math.sin(j * 7));
    ok(!B.vozEnergia(ruido, [[0, 180]]).tramos.length, 'un micrófono abierto con sólo ruido no tiene voz por energía');
    const g = { personas: [[{ id: 'a', voz: [] }], [{ id: 'b', voz: [] }]] };
    B.conEnergia(g, new Map([['a', [[1, 2]]]]));
    ok(JSON.stringify(g.voz_e) === '[[[1,2]],[]]' && JSON.stringify(g.personas[0][0].voz_e) === '[[1,2]]', 'la voz por energía va por lado y por persona (voz_e)');
  }
}

fs.rmSync(dir, { recursive: true, force: true });
console.log(mal ? `\n❌ ${mal} mal` : '\n✅ todo bien');
process.exit(mal ? 1 : 0);
