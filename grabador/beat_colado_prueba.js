// 🎧 La prueba de beat_colado.js, sin red: micrófonos SIMULADOS con los beats y la voz de ULAYA que ya están en voz/.
//     node grabador/beat_colado_prueba.js          el self-check
//     node grabador/beat_colado_prueba.js --tabla  además, los números de cada caso
//     ... --parte=1/3                              sólo ese tercio, para correr los tres a la vez (con la PC ocupada, entera pasa de 100 s)
// Cada micrófono pasa por lo mismo que uno de verdad: parlante y cuarto (filtro y eco), atraso, ruido, Opus a 64 kbps en
// paquetes de 20 ms, la puerta de Discord (sin voz no manda nada) y la llegada con saltos, por PistaOpus.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { PistaOpus } from './ogg.js';
import { beatColado, pcmDe, HZ_BEAT } from './beat_colado.js';

const correr = promisify(execFile);
const VOZ = path.join(path.dirname(fileURLToPath(import.meta.url)), 'voz');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'colado-'));
const TABLA = process.argv.includes('--tabla');
const [PARTE, PARTES] = (process.argv.find((a) => a.startsWith('--parte='))?.slice(8) || '1/1').split('/').map(Number);
if (!(PARTE >= 1 && PARTE <= PARTES)) throw new Error('--parte=1/3, 2/3 o 3/3');
let mal = 0, nroTanda = 0, hechas = 0;
const ok = (c, t) => { console.log((c ? '  ✅ ' : '  ❌ ') + t); if (!c) mal++; };

// el azar siempre igual: una prueba que a veces falla no sirve
let semilla = 7;
const azar = () => { semilla = (semilla * 1103515245 + 12345) & 0x7fffffff; return semilla / 0x7fffffff; };
const HZ = 48000;
const rms = (x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / Math.max(1, x.length));
const nivelVoz = (x) => { let s = 0, n = 0; for (let i = 0; i + 960 <= x.length; i += 960) { const r = rms(x.subarray(i, i + 960)); if (r > 0.00316) { s += r * r; n++; } } return n ? 10 * Math.log10(s / n) : -120; };

export function paquetesDe(b) {
  const out = [];
  let i = 0, partido = [];
  while (i < b.length) {
    const n = b[i + 26], lazos = b.subarray(i + 27, i + 27 + n);
    let p = i + 27 + n;
    for (const l of lazos) { partido.push(b.subarray(p, p + l)); p += l; if (l < 255) { out.push(Buffer.concat(partido)); partido = []; } }
    i = p;
  }
  return out.slice(2);
}

const yaFiltrado = new Map(), yaRef = new Map();
const una = (m, k, f) => { if (!m.has(k)) m.set(k, f()); return m.get(k); };
const filtrado = (ruta, af) => una(yaFiltrado, ruta + '|' + af, () => filtrar(ruta, af));
async function filtrar(ruta, af) {
  const { stdout } = await correr('ffmpeg', ['-v', 'error', '-i', ruta, '-af', af, '-ac', '1', '-ar', String(HZ), '-f', 'f32le', '-'],
    { encoding: 'buffer', maxBuffer: 1 << 28 });
  return new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + (stdout.length & ~3)));
}

/** El micrófono como llega: `Float32Array` a HZ_BEAT desde que arrancó el beat. */
let nro = 0;
async function llega(mic, { puerta = false } = {}) {
  const base = path.join(dir, 'm' + nro++);
  fs.writeFileSync(base + '.f32', Buffer.from(mic.buffer));
  await correr('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(HZ), '-ac', '1', '-i', base + '.f32', '-ac', '2', '-c:a', 'libopus',
    '-b:a', '64k', '-application', 'voip', '-frame_duration', '20', base + '.ogg']);
  const pista = new PistaOpus(base + '-r.ogg');
  let ultimo = 0, abierta = 0;
  paquetesDe(fs.readFileSync(base + '.ogg')).forEach((p, i) => {
    if (puerta) {                             // Discord abre con voz y espera 200 ms antes de cerrar
      if (rms(mic.subarray(i * 960, (i + 1) * 960)) > 0.006) abierta = 10; else if (abierta) abierta--;
      if (!abierta) return;
    }
    ultimo = Math.max(ultimo, i * 20 + azar() * 25);     // la red
    pista.agregar(p, ultimo);
  });
  pista.cerrar();
  const pcm = await pcmDe(base + '-r.ogg');
  for (const s of ['.f32', '.ogg', '-r.ogg']) fs.rmSync(base + s, { force: true });
  return pcm;
}

const beats = JSON.parse(fs.readFileSync(path.join(VOZ, 'beats', 'beats.json'), 'utf8')).beats;
const SEG = 22;                                // la intro con la cuenta y lo que se escucha después
const habla = await filtrado(path.join(VOZ, 'telefono.ogg'), 'volume=-3dB');
const palabras = await Promise.all(['tres', 'dos', 'uno', 'tiempo'].map((p) => filtrado(path.join(VOZ, 'cuenta', p + '.wav'), 'volume=-3dB')));
const poner = (en, x, s, g = 1) => { const a = Math.round(s * HZ); for (let i = 0; i < x.length && a + i < en.length; i++) en[a + i] += x[i] * g; };

/** Un caso. `voz`: 'normal' | 'clavada' (una palabra por golpe) | 'nada'. `fuga`: el beat que se cuela, y cuánto bajo la voz. */
async function caso(b, { voz = 'normal', fuga = null, bajo = 20, atraso = 0.42, puerta = false, feo = false } = {}) {
  const mic = new Float32Array(SEG * HZ);
  if (voz === 'normal') poner(mic, habla, b.entra_s + 0.1);
  if (voz === 'clavada') for (let k = 0; b.entra_s + k * b.golpe_s < SEG; k++) poner(mic, palabras[k % 4], b.entra_s + k * b.golpe_s);
  const vdb = voz === 'nada' ? -20 : nivelVoz(mic);
  if (fuga) {
    const f = await filtrado(path.join(VOZ, 'beats', fuga.archivo), feo
      ? 'highpass=f=500,lowpass=f=3200,acompressor=threshold=0.05:ratio=8,aecho=0.8:0.8:31|59|97|151|223:0.6|0.5|0.4|0.3|0.25'
      : 'highpass=f=220,lowpass=f=6000,aecho=0.8:0.7:23|41|67:0.4|0.3|0.2');
    poner(mic, f, atraso, 10 ** ((vdb - bajo) / 20) / rms(f));
  }
  const ruido = feo ? 0.02 : 0.0012;
  for (let i = 0; i < mic.length; i++) mic[i] += (azar() - 0.5) * ruido;       // el ruido del cuarto
  const [m, ref] = await Promise.all([llega(mic, { puerta }), una(yaRef, b.archivo, () => pcmDe(path.join(VOZ, 'beats', b.archivo)))]);
  // lo más que el proceso queda sin atender otra cosa (una grabación manda y recibe cada 20 ms)
  const t = process.cpuUsage().user;
  const r = await beatColado(m, ref.subarray(0, SEG * HZ_BEAT), { voz_db: vdb });
  return { ...r, ms: Math.round((process.cpuUsage().user - t) / 1000) };
}
const ver = (n, b, r) => TABLA && console.log(`     ${n.padEnd(26)} ${b.titulo.padEnd(16)} ${r.colado ? 'SÍ' : 'no'} · parte ${(r.parte * 100).toFixed(0)} % de ${r.ventanas} · pico ${r.pico.toFixed(1)}`
  + ` · ${r.atraso_ms ?? '—'} ms · ${r.bajo_voz?.toFixed(1) ?? '—'} dB · ${r.ms} ms de CPU`);

async function tanda(nombre, op, espera, texto, cuantos = 3) {
  if (nroTanda++ % PARTES !== PARTE - 1) return null;
  hechas++;
  const lista = cuantos < beats.length ? [beats[0], beats[3], beats[beats.length - 1]].slice(0, cuantos) : beats;
  const rs = await Promise.all(lista.map((b) => caso(b, op(b, beats.indexOf(b))).then((r) => { ver(nombre, b, r); return r; })));
  ok(rs.every((r) => espera(r)), `${texto} (${rs.filter(espera).length} de ${rs.length} beats)`);
  return rs;
}

console.log('🎧 el beat colado');
const cerca = (ms) => (r) => r.colado && Math.abs(r.atraso_ms - ms) < 60;
await tanda('colado fuerte', (b) => ({ fuga: b, bajo: 10 }), cerca(420), 'parlante fuerte (10 dB bajo la voz): lo encuentra, con su atraso');
const m20 = await tanda('colado medio', (b) => ({ fuga: b, bajo: 20 }), cerca(420), 'colado a 20 dB bajo la voz: lo encuentra', 6);
if (m20) ok(m20.every((r) => Math.abs(r.bajo_voz + 20) < 7), 'y dice cuánto se oye: 20 dB bajo la voz, con 7 de margen');
await tanda('colado bajito', (b) => ({ fuga: b, bajo: 27 }), cerca(420), 'colado a 27 dB bajo la voz (se oye en las pausas): lo encuentra');
await tanda('colado lejos', (b) => ({ fuga: b, bajo: 15, atraso: 1.3 }), cerca(1300), 'con 1,3 s de atraso (mala conexión): lo encuentra');
await tanda('colado y feo', (b) => ({ fuga: b, bajo: 15, feo: true }), cerca(420), 'parlante de celular, cuarto con eco y un ventilador: lo encuentra', 6);
await tanda('colado con puerta', (b) => ({ fuga: b, bajo: 14, puerta: true }), (r) => r.colado, 'con la puerta de Discord cortando los silencios: lo encuentra');
await tanda('colado sin voz', (b) => ({ voz: 'nada', fuga: b, bajo: 12 }), (r) => r.colado, 'aunque la persona no diga nada');
await tanda('casi no se oye', (b) => ({ fuga: b, bajo: 45 }), (r) => !r.colado, 'a 45 dB bajo la voz no se oye: no avisa');
await tanda('limpio', () => ({}), (r) => !r.colado, 'micrófono limpio: no avisa');
await tanda('limpio con puerta', () => ({ puerta: true }), (r) => !r.colado, 'limpio y con la puerta: no avisa');
await tanda('clavado en el beat', () => ({ voz: 'clavada' }), (r) => !r.colado, 'rapear clavado en cada golpe NO es tener el beat colado', 6);
await tanda('limpio y ventilador', () => ({ feo: true }), (r) => !r.colado, 'el ventilador solo, sin beat: no avisa');
await tanda('otro beat', (b, i) => ({ fuga: beats[(i + 1) % beats.length], bajo: 12 }), (r) => !r.colado, 'otra música de fondo no se confunde con el beat de ULAYA');

fs.rmSync(dir, { recursive: true, force: true });
console.log(mal ? `\n❌ ${mal} mal` : `\n✅ todo bien: ${hechas} de ${nroTanda} tandas`);
process.exit(mal ? 1 : 0);
