// 🧪 LOS QUE NO RAPEAN, OÍDOS EN SU PISTA (oyentes.js, 13/12/2026), sin red y sin Discord.
//
//     node oyentes_prueba.js
//
// Con mediciones de mentira (no hace falta ffmpeg para casi nada):
//   · dónde escucha cada uno: el MC fuera de SUS turnos, el presentador y el público donde transmiten; el que pone el beat
//     por su micrófono no entra; el que rapea sin estar en la llave (`detectados`) es MC
//   · el byte del nivel y de los cruces, ida y vuelta
//   · lo que ya midió el clip no se vuelve a decodificar; el público corto, por pedazos; el micrófono abierto, de una
//   · el tope de tiempo (`incompleto`) y el de tamaño (`recortado`), y que el `i` de cada fila es el de batallas.json
// Y si hay ffmpeg, que `medirTramo()` da los cruces por cero: un tono grave casi no cruza, el ruido blanco sí, el silencio no.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import * as O from './oyentes.js';

let mal = 0;
const ok = (cond, que) => { console.log((cond ? '  ✅ ' : '  ❌ ') + que); if (!cond) mal++; };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oyentes-prueba-'));
const archivo = (n) => { const f = path.join(dir, n + '.ogg'); fs.writeFileSync(f, 'x'); return f; };

console.log('😂 los que no rapean, en su pista\n');

// ── restar y escuchar ──
ok(JSON.stringify(O.restar([[0, 10]], [[2, 3], [5, 6]])) === '[[0,2],[3,5],[6,10]]', 'restar: lo que queda afuera de los turnos');
ok(JSON.stringify(O.restar([[0, 10]], [[-1, 11]])) === '[]', 'restar: un turno que lo cubre todo no deja nada');
// un MC que transmite 0-30 s y tiene su turno de 10 a 20: escucha de 0 a 9,5 y de 20,5 a 30
const e = O.escuchaDe([[0, 30]], [[10, 20]], 40);
ok(e.length === 2 && e[0][0] === 0 && Math.abs(e[0][1] - 9.8) < 0.01 && Math.abs(e[1][0] - 20.2) < 0.01 && e[1][1] === 30.3,
  `el MC escucha fuera de su turno (con ${O.TURNO_MARGEN_S} s de margen y ${O.MARGEN_S} de aire): ${JSON.stringify(e)}`);
ok(JSON.stringify(O.escuchaDe([[5, 5.1]], [], 40)) === '[[4.7,5.4]]' && O.escuchaDe([[5, 5.01]], [[0, 40]], 40).length === 0,
  'un paquete suelto lleva su aire; adentro del turno propio no hay nada');
ok(O.escuchaDe([[5, 6], [6.8, 7.5]], [], 40).length === 1, `dos ráfagas a menos de ${O.JUNTAR_S} s son una`);
ok(O.escuchaDe([[39.9, 41]], [], 40).every(([, z]) => z <= 40), 'nada pasa del final de la batalla');

// ── el byte, ida y vuelta ──
{
  const rms = Float32Array.from([-120, -100, -60.2, -20, 0, NaN]);
  const zcr = Float32Array.from([0, 0.1, 0.5, 1, 0.02, 0.3]);
  const [r, z] = O.codificar(rms, zcr, 0, 8);
  const d = O.decodificar(r, z);
  ok(d.rms.length === 8 && d.rms[0] === -100 && d.rms[1] === -100 && Math.abs(d.rms[2] + 60) < 0.3 && d.rms[3] === -20 && d.rms[4] === 0
    && d.rms[5] === -100 && d.rms[7] === -100, `el nivel en medio dB, el silencio y lo que falta en −100: ${d.rms.join(' ')}`);
  ok(Math.abs(d.zcr[2] - 0.5) < 0.003 && d.zcr[3] === 1 && O.codificar(rms, null, 0, 3)[1] === '', 'los cruces de 0 a 1; sin cruces, vacío');
}

// ── una batalla de mentira: ana y bea rapean (dos turnos cada una), host habla, eva y fede del público, dj pone el beat ──
const ms = (tr) => tr.map(([a, z]) => [a * 1000, z * 1000]);
const DESDE = 100;
const habla = new Map([
  ['ana', ms([[110, 140], [160, 190], [145, 146]])],          // rapea 10-40 y 60-90 del clip; se ríe a los 45
  ['bea', ms([[100, 200]])],                                   // micrófono abierto toda la batalla
  ['host', ms([[101, 108], [141, 143]])],
  ['eva', ms([[125, 126.5], [170, 171]])],                     // dos reacciones cortas
  ['fede', ms([[100, 200]])],                                  // del público, micrófono abierto
  ['dj', ms([[100, 200]])],                                    // el beat por su micrófono
  ['zed', ms([[110, 112], [120, 122], [130, 132], [140, 142], [175, 176]])], // rapea sin estar en la llave; reacciona a los 75
  ['muda', ms([[500, 501]])],                                  // fuera de la ventana
]);
const turnos = [{ lado: 0, i: 10, f: 40 }, { lado: 1, i: 40, f: 60 }, { lado: 0, i: 60, f: 90 }, { lado: 1, i: 90, f: 100 }];
const b = { desde: DESDE, hasta: 200, clip: 'final-ana-vs-bea.ogg', nombres: ['Ana', 'Bea'], lados: [['ana'], ['bea']],
  personas: [[{ id: 'ana', n: 'Ana' }], [{ id: 'bea', n: 'Bea' }]], guion: { turnos },
  pistas: [{ id: 'ana', rol: 'mc' }, { id: 'bea', rol: 'mc' }, { id: 'host', rol: 'host' }, { id: 'dj', rol: 'beat', por_mic: true }],
  detectados: [{ id: 'zed', turnos: [[10, 12], [20, 22], [30, 32], [40, 42]] }] };
const q = O.quienesEscuchan(b, habla, new Set());
const rol = q.map((x) => x.id + ':' + x.rol).sort().join(',');
ok(rol === 'ana:mc,bea:mc,eva:publico,fede:publico,host:host,zed:mc',
  `quién escucha: ${q.map((x) => x.id + ':' + x.rol).join(', ')} (el del beat y la que no estaba, no)`);
const ana = q.find((x) => x.id === 'ana');
ok(ana.tramos.every(([a, z]) => z <= 9.5 + 0.31 || (a >= 40.5 - 0.31 && z <= 59.5 + 0.31) || a >= 90.5 - 0.31) && ana.tramos.some(([a]) => a > 44 && a < 46),
  `ana escucha sólo fuera de sus turnos, y su risa de los 45 s está: ${JSON.stringify(ana.tramos)}`);
ok(JSON.stringify(q.find((x) => x.id === 'zed').tramos) === '[[74.7,76.3]]',
  `el que rapea sin estar en la llave sólo «escucha» fuera de sus turnos: ${JSON.stringify(q.find((x) => x.id === 'zed').tramos)}`);
ok(q.findIndex((x) => x.id === 'eva') > q.findIndex((x) => x.id === 'host'), 'primero los MCs, después el presentador, al final el público');

// ── medir: lo del clip no se repite, el público corto por pedazos, el abierto de una ──
{
  const rutas = Object.fromEntries(['ana', 'bea', 'host', 'eva', 'fede', 'zed'].map((id) => [id, archivo(id)]));
  const llamadas = [];
  const medir = async (r, desde, dur) => {
    llamadas.push([path.basename(r, '.ogg'), Math.round(desde * 10) / 10, Math.round(dur * 10) / 10]);
    const n = Math.round(dur / O.PASO_S);
    return { rms: Float32Array.from({ length: n }, (_, j) => -30 + (j % 4) * 5), zcr: Float32Array.from({ length: n }, () => 0.2) };
  };
  const n = Math.round(100 / O.PASO_S);
  const medidas = new Map(['ana', 'bea', 'host'].map((id) => [id, { rms: new Float32Array(n).fill(-25), zcr: new Float32Array(n).fill(0.1) }]));
  const r = await O.oyentesDeBatalla({ b, i: 3, habla, ruta: (id) => rutas[id], medidas, nombreDe: (id) => id.toUpperCase(), medir });
  const quien = new Set(llamadas.map((x) => x[0]));
  ok(!quien.has('ana') && !quien.has('bea') && !quien.has('host'), `lo que ya midió el clip no se vuelve a decodificar (se decodificó: ${[...quien].join(', ')})`);
  ok(llamadas.filter((x) => x[0] === 'eva').length === 2 && llamadas.some((x) => x[0] === 'eva' && x[1] === 124.7),
    `el público corto, por pedazos: ${JSON.stringify(llamadas.filter((x) => x[0] === 'eva'))}`);
  ok(JSON.stringify(llamadas.filter((x) => x[0] === 'fede')) === '[["fede",100,100]]', 'el micrófono abierto del público, la ventana entera de una');
  const f = r.fila;
  ok(f.i === 3 && f.clip === b.clip && f.dur === 100 && !r.incompleto, 'la fila lleva el índice de batallas.json, su clip y su duración');
  const ev = f.oyentes.find((o) => o.id === 'eva');
  const d = O.decodificar(ev.tramos[0][2], ev.tramos[0][3]);
  ok(ev.n === 'EVA' && ev.rol === 'publico' && d.rms.length === Math.round((ev.tramos[0][1] - ev.tramos[0][0]) / O.PASO_S) && d.rms[1] === -25,
    `cada tramo trae un cuadro cada ${O.PASO_S * 1000} ms: ${ev.tramos[0][0]}–${ev.tramos[0][1]} s, ${d.rms.length} cuadros`);
  const an = f.oyentes.find((o) => o.id === 'ana');
  ok(an.lado === 0 && O.decodificar(an.tramos[0][2]).rms[0] === -25, 'el MC sale con su lado y con los cuadros del clip');
  // el tope de tiempo: después del presentador no hay más tiempo → el público queda afuera y se dice
  let k = 0;
  const r2 = await O.oyentesDeBatalla({ b, i: 0, habla, ruta: (id) => rutas[id], medidas, medir, sigue: () => k++ < 1 });
  ok(r2.incompleto && r2.fila.oyentes.some((o) => o.id === 'ana') && !r2.fila.oyentes.some((o) => o.id === 'fede'),
    `sin tiempo, lo ya medido sale y el resto no (${r2.fila.oyentes.map((o) => o.id).join(', ')})`);
  // una pista que no se puede leer se saltea; sin archivo, también
  const r3 = await O.oyentesDeBatalla({ b, i: 0, habla, ruta: (id) => (id === 'eva' ? path.join(dir, 'no.ogg') : rutas[id]), medidas,
    medir: async (ru, a, t) => { if (ru.includes('fede')) throw new Error('rota'); return medir(ru, a, t); } });
  ok(!r3.fila.oyentes.some((o) => o.id === 'fede' || o.id === 'eva') && r3.fila.oyentes.some((o) => o.id === 'zed'), 'una pista rota o que no está no frena a las demás');

  // ── la entrega entera: sólo las que tienen clip, el `i` de batallas.json y el tope de tamaño ──
  const bs = [{ ...b, corta: true }, { ...b, clip: null, sinAudio: 'pesa' }, b, { ...b, clip: 'semi-x.ogg' }];
  const doc = await O.armarOyentes({ bs, habla, ruta: (id) => rutas[id], medidasDe: () => medidas, medir, servidor: '1', inicio: '2026-12-13T01:00:00.000Z' });
  ok(doc.v === 1 && doc.inicio === '2026-12-13T01:00:00.000Z' && doc.paso === O.PASO_S && doc.db0 === O.DB0
    && JSON.stringify(doc.batallas.map((x) => x.i)) === '[2,3]', `sólo las batallas con clip, con su índice: ${doc.batallas.map((x) => x.i + ':' + x.clip).join(', ')}`);
  const chico = await O.armarOyentes({ bs, habla, ruta: (id) => rutas[id], medidasDe: () => medidas, medir, bytesMax: 12000 });
  const peso = JSON.stringify(chico).length;
  ok(chico.recortado > 0 && peso < 12000 + 1000 && chico.batallas[0].oyentes[0].rol === 'mc',
    `con tope de 12 KB se sacan oyentes desde el final (el público): ${chico.recortado} afuera, ${(peso / 1000).toFixed(0)} KB`);
  ok(/😂 oyentes: 2 batallas/.test(O.resumenOyentes(doc, 3)), O.resumenOyentes(doc, 3));
}

// ── los cruces por cero de verdad (si hay ffmpeg) ──
let hayFF = true;
try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch (e) { hayFF = false; }
if (!hayFF) console.log('  ⚠️ sin ffmpeg: no pruebo los cruces por cero de medirTramo()');
else {
  const { medirTramo } = await import('./mezcla.js');
  const f = path.join(dir, 'zcr.wav');
  // 1 s de tono de 200 Hz, 1 s de ruido blanco, 1 s de silencio
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=200:d=1:r=48000', '-f', 'lavfi', '-i', 'anoisesrc=c=white:a=0.3:d=1:r=48000',
    '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-filter_complex', '[2:a]atrim=0:1[s];[0:a][1:a][s]concat=n=3:v=0:a=1', f]);
  const m = await medirTramo(f, 0, 3);
  const prom = (a, z) => { let s = 0; for (let j = a; j < z; j++) s += m.zcr[j]; return s / (z - a); };
  const tono = prom(2, 18), ruido = prom(22, 38), silencio = prom(42, 58);
  ok(m.zcr && m.zcr.length === m.rms.length && tono < 0.04 && ruido > 0.3 && silencio === 0,
    `medirTramo() da los cruces por cero: tono de 200 Hz ${tono.toFixed(3)}, ruido ${ruido.toFixed(3)}, silencio ${silencio}`);
}

fs.rmSync(dir, { recursive: true, force: true });
console.log(mal ? `\n❌ ${mal} mal` : '\n✅ todo bien');
process.exit(mal ? 1 : 0);
