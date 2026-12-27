// Las pruebas de 👂 el oído en vivo del grabador (oido_vivo.js): node oido_vivo_prueba.js
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as O from './oido_vivo.js';

let malas = 0, n = 0;
const ok = (c, t, x = '') => { n++; if (!c) malas++; console.log(`  ${c ? '✓' : '✗'} ${t}${c ? '' : '  ' + JSON.stringify(x)}`); };
let t = 1e12;
const env = [], log = [];
let falla = false;
const nuevo = () => new O.OidoVivo({ token: 'tok', vigia: 'https://x', claveCiclo: 'c', ahora: () => t, anotar: (...a) => log.push(a.join(' ')),
  fetch: async (u, o) => { if (falla) throw new Error('red'); env.push({ u, o }); return { ok: true, status: 200 }; } });
const PAQ = Buffer.concat([Buffer.from([0xfc]), Buffer.alloc(59, 7)]);
const habla = (o, id, ms, musica = false, g = 'G') => { for (let i = 0; i < ms; i += 20) { o.paquete(g, id, PAQ, musica); t += 20; } };
const lee = (e) => { const b = O.descifrar(O.claveOido('tok'), e.o.body), l = b.readUInt32BE(0); return { cab: JSON.parse(b.subarray(4, 4 + l)), resto: b.subarray(4 + l) }; };

const o = nuevo();
habla(o, '1', 3000); t += 2000; await o.tanda();
ok(!env.length, '🔒 si nadie escucha, no sale ni un byte');
o.segun({ ok: true, oido: true });
habla(o, '1', 2000); await o.tanda();
ok(!env.length, 'la frase que se está diciendo espera a la pausa');
t += 1000; await o.tanda();
ok(env.length === 1 && env[0].u.endsWith('/avisos/oido-trozo') && env[0].o.headers['x-lg-ciclo'] === 'c', 'con la pausa, sale');
let x = lee(env[0]);
ok(x.cab.g === 'G' && x.cab.f.length === 1 && x.cab.f[0].q === '1' && Math.abs(x.cab.f[0].d - 2000) < 50 && x.cab.f[0].n === x.resto.length && x.resto.subarray(0, 4).toString() === 'OggS', 'con quién, cuándo y su audio', x.cab);
ok(!env[0].o.body.includes('OggS') && !env[0].o.body.includes('"q"'), '🔒 y viaja cifrada');
env.length = 0;
habla(o, '1', 600); t += 400; habla(o, '1', 600); t += 1000; habla(o, '2', 200); t += 1000; await o.tanda();
x = lee(env[0]);
ok(x.cab.f.length === 1 && Math.abs(x.cab.f[0].d - 1600) < 60, 'un respiro no la parte (y se rellena), y un «ajá» no va', x.cab);
env.length = 0;
for (let i = 0; i < 20000; i += 20) { o.paquete('G', 'dj', PAQ, true); o.paquete('G', '1', PAQ, false); t += 20; }
t += 1000; await o.tanda();
ok(!env.length, '🎤 con beat, veinte segundos de corrido son una entrada: no va');
t += 10000; habla(o, '1', 20000); t += 1000; await o.tanda();
x = lee(env[0]);
ok(x.cab.f.length === 2 && x.cab.f[0].d >= 11900 && x.cab.f[1].ms > x.cab.f[0].ms, 'sin beat, quien habla largo sale en dos partes', x.cab);
env.length = 0; falla = true;
habla(o, '1', 1000); t += 1000; await o.tanda(); falla = false; await o.tanda();
ok(!env.length && o.n.fallas === 1 && log.some((l) => /no pudo mandar/.test(l)), 'si no sale, se pierde y sigue');
t += O.VALE_MS; habla(o, '1', 1000); t += 1000; await o.tanda();
ok(!env.length, 'si el Worker deja de decirlo, para solo');
ok(!log.some((l) => /\bG:1\b/.test(l)), '🔒 el log no dice quién');
ok(O.oggDe(Array(3000).fill(PAQ)).length > 180000, 'un ogg largo se arma');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oido-')), ruta = path.join(dir, 'a.ogg');
fs.writeFileSync(ruta, O.oggDe(Array(100).fill(Buffer.from([0xfc, 0xff, 0xfe]))));
const r = spawnSync('ffmpeg', ['-v', 'error', '-i', ruta, '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], { maxBuffer: 1e8 });
if (r.error) console.log('  ⓘ sin ffmpeg: el ogg no se decodifica acá');
else ok(r.status === 0 && Math.abs(r.stdout.length / 32000 - 2) < 0.05 && !String(r.stderr), 'y ffmpeg lo lee con su largo', [r.stdout.length / 32000, String(r.stderr)]);
fs.rmSync(dir, { recursive: true });
console.log(malas ? `\n❌ ${malas} de ${n} mal` : `\n✅ ${n} bien`);
process.exit(malas ? 1 : 0);
