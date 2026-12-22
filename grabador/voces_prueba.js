// 🧪 QUIÉN SUENA Y EN QUÉ SEGUNDO (19/12/2026): los huecos de la pista (ogg.js), lo que no se puede abrir (recepcion.js), el
// rapero sin cuenta en la llave (batallas.js), la compuerta del micrófono abierto y el delay (clip.js).
//
//     node voces_prueba.js        sin red; la parte del audio usa ffmpeg de verdad (~1 min)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { PistaOpus, SILENCIO } from './ogg.js';
import { Recepcion, escucharConMarca } from './recepcion.js';
import { Habla, guion, asignarVacios, armarBatallas, filaBatalla, nombreCerca } from './batallas.js';
import { medirTramo, compuerta } from './mezcla.js';
import * as C from './clip.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'voces-prueba-'));
let mal = 0;
const ok = (c, que) => { console.log((c ? '  ✅ ' : '  ❌ ') + que); if (!c) mal++; };
const azar = (s) => () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };

// ── 🕳️ los huecos ──
console.log('🕳️ lo que se pierde en el camino deja su hueco\n');
/** Dónde queda cada paquete en la pista: un `PistaOpus` que anota en vez de escribir. */
function ubicar(eventos, op) {
  const p = new PistaOpus(path.join(dir, 'u.ogg'), 1, op);
  const en = [];
  for (const { ms, i, rtp } of eventos) {
    const x = Buffer.from([0xfc, 1, i & 255, i >> 8]);      // un paquete de 20 ms con su número adentro
    if (rtp) x.rtp = rtp;
    p.agregar(x, ms);
  }
  p.cerrar();
  // leído de vuelta del archivo, paquete por paquete
  const b = fs.readFileSync(p.ruta);
  let k = 0, n = 0;
  while (k < b.length) {
    const s = b[k + 26]; let q = k + 27 + s;
    for (let j = 0; j < s; j++) { const l = b[k + 27 + j]; if (l === 4 && b[q] === 0xfc && b[q + 1] === 1) en.push([b.readUInt16LE(q + 2), n * 20]); if (n || l <= 4) n++; q += l; }
    k = q;
  }
  const base = en.length ? en[0][1] - eventos.find((e) => e.i === en[0][0]).i * 20 : 0;
  return { en: en.map(([i, t]) => [i, t - base]), p };
}
// un minuto de rap sin pausas, con 7 % de pérdida en rachas, 0–80 ms de variación y un corte de 400 ms que llega después
const r = azar(7), eventos = [];
let pierde = 0, ts0 = 0xfffff000;                            // (la cuenta da la vuelta a los 32 bits en el medio)
for (let i = 0; i < 3000; i++) {
  if (pierde > 0) { pierde--; continue; }
  if (r() < 0.018) { pierde = Math.floor(1 + r() * 6); continue; }
  const manda = i * 20, corte = i >= 1500 && i < 1520 ? (1520 - i) * 20 : 0;
  eventos.push({ i, ms: 1000 + manda + (i ? r() * 80 : 0) * (corte ? 0 : 1) + corte, rtp: { ssrc: 5, seq: i & 0xffff, ts: (ts0 + i * 960) >>> 0 } });
}
eventos.sort((a, b) => a.ms - b.ms);
const peor = (u) => Math.max(...u.en.map(([i, t]) => Math.abs(t - i * 20)));
const viejo = ubicar(eventos, { huecos: false }), conRtp = ubicar(eventos, { huecos: true });
const sinRtp = ubicar(eventos.map(({ i, ms }) => ({ i, ms })), { huecos: true });
ok(peor(viejo) > 2000, `antes: al minuto la voz iba hasta ${(peor(viejo) / 1000).toFixed(1)} s corrida (se perdió el ${(100 - eventos.length / 30).toFixed(0)} %)`);
ok(peor(conRtp) <= 60, `con la marca del paquete, cada uno en su lugar (peor: ${peor(conRtp)} ms)`);
ok(peor(sinRtp) <= 500, `y sin marca, sólo con la llegada, nunca más de ${peor(sinRtp)} ms`);
ok(Math.abs(conRtp.p.perdidos / 960 - (3000 - eventos.length)) <= 25,
  `cuenta lo que faltó: ${conRtp.p.perdidos / 960} de ${3000 - eventos.length} paquetes`);
// el wifi trabado 420 ms: lo atrasado llega todo junto. Y una pausa de verdad de 500 ms sigue ahí
const trab = Array.from({ length: 300 }, (_, i) => ({ i, ms: 500 + (i >= 100 && i < 121 ? 121 : i) * 20 }));
ok(peor(ubicar(trab, { huecos: false })) === 420 && peor(ubicar(trab, { huecos: true })) <= 60, `la red trabada no atrasa la voz (antes 420 ms, ahora ${peor(ubicar(trab, { huecos: true }))})`);
const pausa = Array.from({ length: 300 }, (_, i) => ({ i, ms: 500 + i * 20 + (i >= 100 ? 500 : 0) }));
ok(ubicar(pausa, { huecos: true }).en.every(([i, t]) => t === i * 20 + (i >= 100 ? 500 : 0)), 'y una pausa de verdad se respeta');
// nada se perdió: idéntico a antes, con y sin marca
const bien = Array.from({ length: 500 }, (_, i) => ({ i, ms: 500 + i * 20 + (i % 7) * 5, rtp: { ssrc: 1, seq: i, ts: i * 960 } }));
ok(peor(ubicar(bien, { huecos: true })) === 0 && ubicar(bien, { huecos: true }).p.perdidos === 0, 'sin pérdida no cambia nada');
// dos paquetes desordenados y uno repetido
const raro = [0, 1, 3, 2, 4, 4, 5].map((i, k) => ({ i, ms: 500 + k * 20, rtp: { ssrc: 1, seq: i, ts: i * 960 } }));
ok(JSON.stringify(ubicar(raro, { huecos: true }).en) === JSON.stringify([0, 1, 2, 3, 4, 5].map((i) => [i, i * 20])), 'el que llega desordenado toma su hueco y el repetido no se escribe');
// una marca que salta no corre la pista, y al reconectar (otro ssrc) sigue
const salta = bien.map((e, k) => (k < 200 ? e : { ...e, rtp: { ssrc: k < 350 ? 1 : 9, seq: k, ts: k * 960 + 5e7 } }));
ok(peor(ubicar(salta, { huecos: true })) <= 60, 'una marca que salta no corre la pista');

// ── 📡 la recepción ──
console.log('\n📡 un paquete que no se abre no corta la voz\n');
{
  const pak = Buffer.alloc(40); pak.writeUInt16BE(77, 2); pak.writeUInt32BE(123456, 4); pak.writeUInt32BE(42, 8);
  let que = 'bien', avisos = 0, t = 0;
  const R = { parsePacket() { if (que === 'tira') throw new Error('x'); return que === 'nada' ? null : Buffer.from([1, 2]); } };
  const rec = new Recepcion();
  ok(escucharConMarca(R, rec, () => t, () => { avisos++; }) && !escucharConMarca(R, rec, () => t), 'se pone una sola vez');
  const p = R.parsePacket(pak, 'm', null, null, 'ana');
  ok(p.length === 2 && p.rtp.seq === 77 && p.rtp.ts === 123456 && p.rtp.ssrc === 42, 'cada paquete lleva su marca');
  que = 'tira'; t = 5000;
  let tiro = false;
  try { for (let i = 0; i < 10; i++) { t += 20; if (R.parsePacket(pak, 'm', null, null, 'ana')) tiro = true; } } catch (e) { tiro = true; }
  que = 'nada'; t = 20000; R.parsePacket(pak, 'm', null, null, 'ana');
  ok(!tiro && avisos === 2, 'el error no sale: se descarta ese paquete y se avisa una vez por tramo');
  ok(JSON.stringify(rec.json()) === JSON.stringify({ ana: { paq: 1, rotos: 11, tramos: [[5020, 5200, 10], [20000, 20000, 1]] } }), 'y queda contado, con sus segundos');
  ok(escucharConMarca({}, rec, () => 0) === false, 'si la librería cambió por dentro, no toca nada');
}

// ── 🔇 el rapero sin cuenta ──
console.log('\n🔇 el que rapeó sin cuenta en la llave\n');
{
  ok(nombreCerca('ihan', 'Iahn 🇲🇽') && nombreCerca('THO 2', 'T.H.O') && nombreCerca('taniel', 'Than1el') && nombreCerca('Tavo', 'Gustavoquintanaprime')
    && !nombreCerca('Sami', 'Samuel') && !nombreCerca('Volk', 'Kyss'), 'reconoce el nombre escrito de otra manera, y no otro');
  // los filtros de FLB del 14/12: cuatro lados, «ihan» sin cuenta; Makma presenta y habla encima de todos
  const T = (xs) => xs.map(([a, z]) => [a * 1000, z * 1000]);
  const habla = new Map([['1', T([[20, 30], [60, 70], [100, 110]])], ['2', T([[30.5, 40], [70.5, 80], [110.5, 120]])], ['4', T([[50.5, 59.5], [90.5, 99.5], [130.5, 140]])],
    ['3', T([[40.3, 50], [80.4, 90], [120.2, 130]])], ['host', T([[5, 18], [36, 48], [85, 93]])], ['pub', T([[42, 43], [71, 72.5]])]]);
  const musica = new Map([['bot', T([[15, 145]])]]);
  const voces = new Map([['1', ['Vandu']], ['2', ['Volk']], ['3', ['Iahn 🇲🇽']], ['4', ['Kyss']], ['host', ['Makma']], ['pub', ['Ihancito']]]);
  const nueva = (n3 = 'ihan') => ({ desde: 0, hasta: 150, nombres: ['Vandu', 'Volk', n3, 'Kyss'], lados: [['1'], ['2'], [], ['4']], ids: ['1', '2', '4'],
    personas: [[{ n: 'Vandu', id: '1' }], [{ n: 'Volk', id: '2' }], [{ n: n3, id: '' }], [{ n: 'Kyss', id: '4' }]] });
  const b = nueva(); let g = guion(b, habla, musica);
  ok(asignarVacios(b, g, habla, new Set(['host']), voces) && b.personas[2][0].id === '3' && b.ids.includes('3'), 'el lado sin cuenta es quien rapeó en sus turnos');
  g = guion(b, habla, musica);
  ok(g.turnos.filter((t) => t.lado === 2).length === 3 && !b.invitados, 'y sus tres turnos salen en el guion');
  const d = nueva('Zeta'); asignarVacios(d, guion(d, habla, musica), habla, new Set(['host']), voces);
  ok(d.personas[2][0].id === '3', 'sin nombre parecido: un solo lado callado y un solo rapero de más');
  const dos = nueva('Zeta'); dos.personas[2].push({ n: 'Otro', id: '' });
  asignarVacios(dos, guion(dos, habla, musica), habla, new Set(['host']), voces);
  ok(dos.personas[2].every((p) => !p.id) && dos.invitados.length === 1 && dos.invitados[0].id === '3' && dos.invitados[0].turnos.length === 3, 'si no se sabe quién es, entra como invitado, sólo en sus turnos');
  // una batalla de dos que hablaron los dos: quien comenta una vez entre rondas no es un rapero
  const h2 = new Map([['1', T([[20, 30], [60, 70]])], ['2', T([[30.5, 40], [70.5, 80]])], ['pub', T([[41, 50]])]]);
  const e = { desde: 0, hasta: 100, nombres: ['A', 'B'], lados: [['1'], ['2']], ids: ['1', '2'], personas: [[{ n: 'A', id: '1' }], [{ n: 'B', id: '2' }]] };
  ok(!asignarVacios(e, guion(e, h2, musica), h2, new Set(), voces) && !e.invitados, 'el que comenta una vez entre rondas no entra');
}

// ── 🚪🕰️ con audio de verdad ──
console.log('\n🚪🕰️ la compuerta y el delay\n');
const AQUI = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { maxBuffer: 1 << 28 });
const FR = ['hola', 'bajo', 'corta', 'noteoigo', 'satura', 'telefono', 'escucha', 'otravez'];
const VOZ = path.join(dir, 'voz.wav'), BEAT = path.join(dir, 'beat.wav'), SEG = 110;
ff([...FR.flatMap((f) => ['-i', path.join(AQUI, 'voz', f + '.ogg')]), '-filter_complex', FR.map((_, i) => `[${i}:a]`).join('') + `concat=n=${FR.length}:v=0:a=1,aloop=loop=-1:size=2e6,atrim=0:${SEG},aformat=sample_rates=48000:channel_layouts=mono[o]`, '-map', '[o]', VOZ]);
ff(['-i', path.join(AQUI, 'voz', 'beats', 'djbootrax-3000km.ogg'), '-af', `atrim=15,asetpts=PTS-STARTPTS,aloop=loop=-1:size=2e6,atrim=0:${SEG},volume=-5dB,aformat=sample_rates=48000:channel_layouts=mono`, BEAT]);
/** La pista de un MC: su voz en `turnos`, ruido, y `fuga` dB del beat y `eco` dB de la voz del rival, todo `atraso` ms tarde. */
function mc(nombre, turnos, { atraso = 0, fuga = null, ecoDe = null, eco = -22, abierto = true } = {}) {
  const dentro = turnos.map(([a, z]) => `between(t,${a},${z})`).join('+'), otro = (ecoDe || [[0, 0]]).map(([a, z]) => `between(t,${a},${z})`).join('+');
  const f = path.join(dir, nombre + '.ogg');
  ff(['-i', VOZ, '-i', BEAT, '-f', 'lavfi', '-i', `anoisesrc=c=pink:a=${abierto ? 0.004 : 0}:d=${SEG}:r=48000`, '-filter_complex',
    `[0:a]asplit=2[v1][v2];[v1]volume=volume='${dentro}':eval=frame,volume=-4dB[v];[v2]atrim=30,asetpts=PTS-STARTPTS,apad=whole_dur=${SEG},volume=volume='${otro}':eval=frame,volume=${ecoDe ? eco : -91}dB[e];`
    + `[1:a]volume=${fuga == null ? -91 : fuga}dB[b];[v][e][b]amix=inputs=3:normalize=0,adelay=${Math.max(1, atraso)}:all=1[x];[x][2:a]amix=inputs=2:normalize=0:duration=shortest[o]`,
    '-map', '[o]', '-ac', '2', '-c:a', 'libopus', '-b:a', '64k', f]);
  return f;
}
const T1 = [[10, 22], [40, 52], [70, 82]], T2 = [[24, 36], [54, 66], [86, 98]];
const beatOgg = path.join(dir, 'bot.ogg'); ff(['-i', BEAT, '-ac', '2', '-c:a', 'libopus', '-b:a', '64k', beatOgg]);
async function armar(ana, bea, paqBea = [[0, SEG * 1000]]) {
  const habla = new Map([['ana', T1.map(([a, z]) => [a * 1000, z * 1000])], ['bea', paqBea]]), musica = new Map([['bot', [[0, SEG * 1000]]]]);
  const b = { desde: 0, hasta: SEG, ids: ['ana', 'bea'], lados: [['ana'], ['bea']], nombres: ['Ana', 'Bea'], personas: [[{ n: 'Ana', id: 'ana' }], [{ n: 'Bea', id: 'bea' }]] };
  b.guion = guion(b, habla, musica);
  const sal = path.join(dir, 'sal.ogg');
  let entradas = null;
  const x = await C.clipDeBatalla({ b, habla, musica, ruta: (id) => ({ ana, bea, bot: beatOgg })[id], salida: sal,
    mezclar: async (e, d, dur, s) => { entradas = e; return (await import('./mezcla.js')).mezclarTramo(e, d, dur, s); } });
  return { b, x, sal, entradas, bea: x.pistas.find((p) => p.id === 'bea') };
}
const ana = mc('ana', T1, { abierto: false });
{
  const bea = mc('bea', T2, {});
  const a = await armar(ana, bea);
  ok(a.bea.abierto && a.entradas[1].compuerta && !a.entradas[0].compuerta, 'el micrófono abierto lleva compuerta; el otro, no');
  // la pista de bea sola, con su compuerta: el ruido baja y su voz queda igual
  const g = path.join(dir, 'g.ogg'); ff(['-i', bea, '-af', compuerta(a.entradas[1].compuerta.tramos, a.entradas[1].compuerta.piso_db), '-c:a', 'libopus', '-b:a', '64k', g]);
  const m0 = await medirTramo(bea, 0, SEG), m1 = await medirTramo(g, 0, SEG);
  const prom = (m, tr) => { let s = 0, n = 0; tr.forEach(([p, q]) => { for (let j = p * 20; j < q * 20; j++) { s += 10 ** (m.rms[j] / 10); n++; } }); return 10 * Math.log10(s / n); };
  const ruido = prom(m0, [[42, 50]]) - prom(m1, [[42, 50]]), suya = prom(m0, T2) - prom(m1, T2);
  ok(ruido > 15 && Math.abs(suya) < 0.3, `en el turno del otro su micrófono queda ${ruido.toFixed(0)} dB abajo y su voz no cambia (${suya.toFixed(2)} dB)`);
  let sil = 0; for (const [p, q] of T2) for (let j = p * 20; j < q * 20; j++) if (m0.rms[j] > -40 && m1.rms[j] < m0.rms[j] - 3) sil++;
  ok(sil === 0, 'ninguna sílaba suya se corta');
  ok(!a.bea.fuga && !a.x.corridas.size && !a.entradas[1].atraso, 'sin el beat por su micrófono no se mide delay: no se toca');
}
{
  const tarde = mc('tarde', T2, { atraso: 240, fuga: -28 });
  const a = await armar(ana, tarde);
  ok(a.bea.fuga && Math.abs(a.bea.fuga.s - 0.24) <= 0.02 && Math.abs(a.bea.atraso_ms - 240) <= 20, `el beat que se le cuela dice su ida y vuelta: ${a.bea.atraso_ms} ms (eran 240)`);
  const f = path.join(dir, 'f.ogg'); ff(['-ss', String(a.entradas[1].atraso), '-i', tarde, '-c:a', 'libopus', f]);
  const m = await medirTramo(f, 0, SEG), v = await medirTramo(mc('justa', T2, {}), 0, SEG);
  const q = C.retraso(v.fino, m.fino, T2), q2 = C.retraso(m.fino, v.fino, T2);
  ok(Math.min(q.s, q2.s) <= 0.02, `su voz queda a ${Math.round(Math.min(q.s, q2.s) * 1000)} ms de donde iba`);
  const t = a.b.guion.turnos.find((y) => y.lado === 1 && y.f > 30);
  ok(a.b.guion && a.x.corridas.get('bea') > 0 && C.correrGuion(structuredClone(a.b.guion), a.x.corridas).personas[1][0].atraso_ms === a.bea.atraso_ms && !!t, 'y el guion se corre igual que la voz');
  const poco = await armar(ana, mc('poco', T2, { atraso: 40, fuga: -28 }));
  ok(poco.bea.fuga && !poco.x.corridas.size, '40 ms no se corrigen (se anotan)');
}
{
  const eco = mc('eco', T2, { atraso: 300, ecoDe: T1.map(([a, z]) => [a, z]), eco: -14 });
  // lo que se cuela en bea es la voz de ana: la fuente es la misma voz, 30 s más adelante
  const anaE = path.join(dir, 'anaE.ogg');
  ff(['-i', VOZ, '-af', `atrim=30,asetpts=PTS-STARTPTS,apad=whole_dur=${SEG},volume=volume='${T1.map(([a, z]) => `between(t,${a},${z})`).join('+')}':eval=frame,volume=-4dB`, '-ac', '2', '-c:a', 'libopus', '-b:a', '64k', anaE]);
  const a = await armar(anaE, eco);
  const suyo = (a.x.energia.get('bea') || []).reduce((s, [p, q]) => s + T1.reduce((r2, [x, y]) => r2 + Math.max(0, Math.min(y, q) - Math.max(x, p)), 0), 0);
  ok(a.bea.eco_s > 10 && suyo < 3, `la voz del rival por el parlante no es suya: ${a.bea.eco_s} s de eco afuera (quedan ${suyo.toFixed(1)} s)`);
}
fs.rmSync(dir, { recursive: true, force: true });
console.log(mal ? `\n❌ ${mal} mal` : '\n✅ todo bien');
process.exit(mal ? 1 : 0);
