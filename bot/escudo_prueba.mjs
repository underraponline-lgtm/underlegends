// 🛡️ La prueba de las piezas del logo de una crew (bot/escudo_piezas.js). node bot/escudo_prueba.mjs
// Con `--escribir` vuelve a armar bot/escudo_casos.json, que ata este dibujo con el de Python (comun/logo_crew.py): sólo
// cuando el dibujo cambia a propósito.
import { readFileSync, writeFileSync } from 'node:fs';
import * as P from './escudo_piezas.js';

let mal = 0, bien = 0;
const ok = (c, t) => { if (c) bien += 1; else { mal += 1; console.log('  🔴 ' + t); } };
const RUTA = new URL('./escudo_casos.json', import.meta.url);

// ── los casos: cada pieza nueva una vez por lo menos, más lo que no vale ──
const k = Object.keys;
const uno = (xs, i) => xs[i % xs.length];
const cods = [];
for (let i = 0; i < 48; i++) {
  cods.push(P.escribirPiezas({ forma: uno(k(P.FORMAS), i), simb: uno(k(P.SIMBOLOS), i), a: uno(P.COLORES, i), b: uno(P.COLORES, i + 5), c: uno(P.COLORES, i + 9),
    div: uno(k(P.DIVISIONES), i), borde: uno(P.BORDES, i), tex: i % 3 ? uno(k(P.TEXTURAS), i) : '', texf: 1 + (i % 3), tam: 60 + (i % 15) * 5, giro: -45 + (i % 19) * 5,
    sube: -15 + (i % 7) * 5, espejo: i % 2, contorno: i % 4 ? 0 : 1, simb2: i % 2 ? uno(k(P.SIMBOLOS).filter((x) => x !== 'sigla'), i + 3) : '', lugar2: uno(k(P.LUGARES), i),
    c2: i % 5 ? '' : 'abcdef', cborde: i % 3 ? '030304' : 'c9a227', adorno: uno(['', ...k(P.NOMBRE_ADORNO)], i), cadorno: i % 2 ? 'f2b705' : '' }));
}
cods.push('esc:escudo.sigla.112233.f2b705.liso.ninguno.f2b705.ÑÑ', 'esc:escudo.micro.123456.f6f6f6~t-puntos', 'esc:placa.micro.0e0e10.f2b705.LDB~o-cinta');
const malos = ['esc:escudo.micro.123456.f6f6f6~', 'esc:escudo.micro.123456.f6f6f6~t-nada', 'esc:escudo.micro.123456.f6f6f6~z-90,t-puntos', 'esc:escudo.micro.123456.f6f6f6~z-100',
  'esc:escudo.micro.123456.f6f6f6~z-91', 'esc:escudo.micro.123456.f6f6f6~g--050', 'esc:escudo.micro.123456.f6f6f6~t-puntos,t-rayas', 'esc:escudo.micro.123456.f6f6f6~s-sigla',
  'esc:constructor.micro.123456.f6f6f6~t-puntos', 'esc:escudo.toString.123456.f6f6f6~t-puntos', 'esc:escudo.micro.123456.f6f6f6~o-corona"><script>'];
const casos = [...cods.map((cod) => ({ cod, svg: P.dibujoNuevo(P.leerPiezas(cod), 'ABC', 'k') })), ...malos.map((cod) => ({ cod, svg: null }))];
if (process.argv.includes('--escribir')) { writeFileSync(RUTA, '[\n' + casos.map((c) => JSON.stringify(c)).join(',\n') + '\n]\n'); console.log('  casos escritos: ' + casos.length); }
const guardados = JSON.parse(readFileSync(RUTA, 'utf8'));
ok(guardados.length === casos.length && casos.every((c, i) => c.cod === guardados[i].cod && c.svg === guardados[i].svg), 'el dibujo es el de los casos guardados (si cambió a propósito: --escribir)');

ok(cods.every((c) => { const e = P.leerPiezas(c); return e && P.esNuevo(e) && P.ponerSigla(P.escribirPiezas(e), e.sigla) === c; }), 'cada código se lee y se vuelve a escribir igual');
ok(malos.every((c) => P.leerPiezas(c) === null && !P.piezasOk(c)), 'lo que no está en el catálogo, desordenado o repetido, no vale');
ok(casos.every((c) => !c.svg || (!/undefined|NaN|<script/.test(c.svg))), 'ningún dibujo sale con un hueco');

// ── lo de antes, igual que siempre ──
const viejos = ['esc:circulo.estrella.e5484d.29b298', 'esc:rombo.micro.29b298.9b5cff', 'esc:circulo.calavera.2f6fdb.e5484d.franja.fino.f6f6f6', 'esc:escudo.sigla.e41373.f6f6f6.banda.doble.f2b705.MTR'];
ok(viejos.every((c) => P.esDeAntes(c)) && !P.esDeAntes('esc:placa.micro.0e0e10.f2b705') && !P.esDeAntes('https://x') && Object.entries({ forma: P.FORMAS, simb: P.SIMBOLOS, div: P.DIVISIONES })
  .every(([k, xs]) => P.DE_ANTES[k].every((x) => xs[x] !== undefined) && P.piezasHoy(true)[k].length >= P.DE_ANTES[k].length), 'las piezas de antes se saben cuáles son');
ok(viejos.every((c) => P.piezasOk(c) && !P.esNuevo(P.leerPiezas(c)) && P.ponerSigla(P.escribirPiezas(P.leerPiezas(c)), P.leerPiezas(c).sigla) === c), 'los escudos de hoy se leen igual y van por el dibujo de siempre');

// ── la sigla, los colores y lo que se gana ──
ok(P.ponerSigla('esc:placa.micro.0e0e10.f2b705~o-cinta', 'LDB') === 'esc:placa.micro.0e0e10.f2b705.LDB~o-cinta'
  && P.ponerSigla('esc:placa.micro.0e0e10.f2b705.LDB~o-cinta', 'KS') === 'esc:placa.micro.0e0e10.f2b705.KS~o-cinta'
  && P.ponerSigla('esc:placa.micro.0e0e10.f2b705~t-puntos', 'KS') === 'esc:placa.micro.0e0e10.f2b705~t-puntos', 'la cinta lleva la sigla y cambia con la de la crew');
ok(!P.piezasOk('esc:escudo.micro.123456.123456') && !P.piezasOk('esc:escudo.micro.123456.133557') && P.piezasOk('esc:escudo.micro.123456.f0f0f0')
  && P.piezasOk('esc:escudo.micro.9b5cff.2f6fdb'), 'un color libre vale si el símbolo se ve; entre los 16 de siempre, como antes');
ok(P.adornoCerrado('esc:escudo.micro.123456.f6f6f6~o-corona', { tm: 3, u: 9 }) === 'corona' && P.adornoCerrado('esc:escudo.micro.123456.f6f6f6~o-corona', { tm: 4 }) === ''
  && P.adornoCerrado('esc:escudo.micro.123456.f6f6f6~o-llamas', { tm: 6, u: 3 }) === 'llamas' && P.adornoCerrado('esc:escudo.micro.123456.f6f6f6~o-cinta', null) === '',
'los adornos se abren con el mejor tier o las semanas unidas');
ok(k(P.ABRE_ADORNO).sort().join() === k(P.NOMBRE_ADORNO).sort().join() && k(P.FORMAS).join() === k(P.NOMBRE_FORMA).join() && k(P.SIMBOLOS).filter((x) => !P.NOMBRE_SIMBOLO[x]).length === 0
  && k(P.DIVISIONES).join() === k(P.NOMBRE_DIVISION).join() && k(P.TEXTURAS).join() === k(P.NOMBRE_TEXTURA).join() && P.BORDES.every((b) => P.NOMBRE_BORDE[b]), 'cada pieza tiene su nombre');
console.log(mal ? '  🔴 escudo: ' + mal + ' mal, ' + bien + ' bien' : '  ✅ escudo: ' + bien + ' bien, ' + casos.length + ' casos');
process.exit(mal ? 1 : 0);
