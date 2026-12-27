// 🧪 Lo grabado en el disco del contenedor pasa al volumen (reserva.js `ponerASalvo()`), sin red ni ffmpeg. 26/12/2026.
//
//     node grabador/a_salvo_prueba.js
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ponerASalvo, pesoDe } from './reserva.js';

let mal = 0;
const ok = (c, que, det = '') => { console.log((c ? '  ✅ ' : '  ❌ ') + que + (c ? '' : '   ' + JSON.stringify(det))); if (!c) mal++; };
const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'a_salvo_'));
const temporal = path.join(raiz, 'contenedor'), base = path.join(raiz, 'volumen');
fs.mkdirSync(base);
const grabada = (n) => {
  const d = path.join(temporal, n);
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, '1.ogg'), Buffer.alloc(50000, 7));
  fs.writeFileSync(path.join(d, 'estado.json'), JSON.stringify({ v: 1, seg: 5520, cortada: true }));
  return d;
};
try {
  console.log('\n💽→💾 lo grabado, a salvo de un reinicio\n');
  const d = grabada('900000000000000001-a');
  const q = await ponerASalvo(d, base, 1e9);
  ok(q === path.join(base, '900000000000000001-a') && pesoDe(q) === pesoDe(d), 'se copia entera al volumen', q);
  ok(JSON.parse(fs.readFileSync(path.join(q, 'estado.json'), 'utf8')).seg === 5520, 'con el estado.json que lee `recuperar()` al volver');
  ok(fs.readdirSync(base).length === 1, 'sin dejar la copia a medias', fs.readdirSync(base));
  ok(await ponerASalvo(q, base, 1e9) === null, 'la que ya está en el volumen no se toca');
  const e = grabada('900000000000000002-b');
  ok(await ponerASalvo(e, base, 1000) === null && fs.existsSync(path.join(e, '1.ogg')) && !fs.existsSync(path.join(base, path.basename(e))),
    'si no entra, queda donde estaba');
  ok(await ponerASalvo(path.join(raiz, 'no_existe'), base, 1e9) === null, 'una carpeta que ya no está no rompe el apagado');
  // 🔎 y que index.js la llame en los tres momentos: al terminar (antes de mezclar), apagada mezclando y apagada grabando
  const src = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'index.js'), 'utf8').replace(/\r\n/g, '\n');
  const cuerpo = (desde, hasta) => src.slice(src.indexOf(desde), src.indexOf(hasta, src.indexOf(desde)));
  const apaga = cuerpo('  async dejarParaDespues() {', '\n  /** 🏁'), fin = cuerpo('  async terminar(razon) {', '\n  /** ⏳');
  ok((apaga.match(/await this\.aSalvo\(\)/g) || []).length === 2 && apaga.indexOf('p.cerrar()') < apaga.lastIndexOf('this.aSalvo()'),
    'al apagarse, las dos veces, y con las pistas ya cerradas');
  ok(fin.indexOf('p.cerrar()') > 0 && fin.indexOf('p.cerrar()') < fin.indexOf('this.aSalvo()') && fin.indexOf('this.aSalvo()') < fin.indexOf('this.entregar('),
    'al terminar, antes de mezclar (la mezcla tarda unos 20 min)');
} finally { fs.rmSync(raiz, { recursive: true, force: true }); }
console.log(mal ? `\n❌ ${mal} mal\n` : '\n✅ todo bien\n');
process.exit(mal ? 1 : 0);
