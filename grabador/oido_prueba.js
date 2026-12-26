// 🔇🏆 La prueba de oido.js (¿sigue oyendo?, ¿siguen rapeando?) y de `tieneCampeon()` de reserva.js, sin red ni librerías.
// Corre en chequeos.yml:  node grabador/oido_prueba.js
import fs from 'node:fs';
import { tocaReconectar, siguenRapeando, textoSorda } from './oido.js';
import { tieneCampeon, decidirFin } from './reserva.js';

let mal = 0;
const ok = (v, que) => { console.log((v ? '  ✅ ' : '  ❌ ') + que); if (!v) mal++; };

console.log('\n🔇 ¿sigue oyendo?\n');
const T = (o, c = 120) => tocaReconectar({ callada: 130, abiertos: 5, ...o }, c);
ok(T({}) && !T({ callada: 119 }), '2 min sin un paquete de nadie con 5 micrófonos abiertos: vuelve a entrar; antes, no');
ok(!T({ abiertos: 1 }) && !T({ abiertos: 0, callada: 9999 }), 'con uno solo esperando, o todos silenciados, el silencio es normal');
ok(!T({ intentos: 1, desde: 200 }) && T({ intentos: 1, desde: 240 }) && !T({ intentos: 2, desde: 400 }) && T({ intentos: 9, desde: 900 }),
  'si no alcanzó, espera cada vez más: 4 min, 8 min, y nunca más de 15');
ok(!T({ callada: 99999 }, 0), 'SORDA_S=0 lo apaga');

console.log('\n🎤 ¿siguen rapeando?\n');
const min = 60000;
const M = (o) => new Map(Object.entries(o));
const dos = { a: [[52 * min, 52.8 * min]], b: [[53 * min, 53.9 * min]] };
ok(siguenRapeando(M(dos), M({ beat: [[52 * min, 54 * min]] }), 55 * min), 'un beat y dos que hablan en los últimos 10 min: sí');
ok(!siguenRapeando(M(dos), M({}), 55 * min) && !siguenRapeando(M({ a: dos.a }), M({ beat: [[52 * min, 54 * min]] }), 55 * min),
  'charla sin beat, o uno solo con beat: no');
ok(!siguenRapeando(M(dos), M({ beat: [[52 * min, 54 * min]] }), 70 * min), 'lo de hace más de 10 min no cuenta');

console.log('\n🏆 ¿la llave tiene campeón, o es la plantilla?\n');
const cruces = 'SEMIFINAL\nAna vs Bea\nFINAL\n vs \n';
const no = [cruces + '**__CAMPEON:__**\n**__SUBCAMPEON:__**\n**__M.V.P:__**', cruces + 'Campeón: ______\nSubcampeón: ______',
  cruces + '🥇 CAMPEÓN: <@>\n🥈 SUBCAMPEÓN: <@>', cruces + 'Ganador SF1 VS Ganador SF2\n🏆 CAMPEONES: Dupla —', cruces + '🏆 Campeón: por definir',
  cruces + '**__SUBCAMPEON:__** Bea', cruces + '<:1erPuesto:113>┋ SINEDITAR\n<:2oPuesto:114>┋ SINEDITAR', cruces + '<:1erPuesto:1131416984043663441>┋ \n<:2oPuesto:1131417087450042429>┋ ', cruces + '<:CAMPEON1:144> ⋯ ❰ ❱ ⋯ <:CAMPEON1:144>',
  '# COPA DE CAMPEONES #3\n' + cruces,
  cruces + '🥇 CAMPEÓN:\n@everyone'];
for (const t of no) ok(!tieneCampeon(t), 'no: ' + t.replace(cruces, '…').replace(/\n/g, ' / ').slice(0, 80));
const si = [cruces + '**__CAMPEON:__** Ana🇦🇷\n**__SUBCAMPEON:__** Bea', cruces + '🏆 CAMPEONES: Dupla 1 (Ana & Bea) —', cruces + '🥇 CAMPEÓN: <@1266557884058046507>',
  cruces + '🥇 CAMPEÓN:\nAna 🇨🇱\n🥈 SUBCAMPEÓN:\nBea', cruces + '<:1erPuesto:113>┋ <@126655788405804650>', cruces + 'campeon🏆ana', cruces + '<:CAMPEON1:144> ⋯ ❰ <@126655788405804650> ❱ ⋯ <:CAMPEON1:144>', '🏆 CAMPEÓN: Inku', '1er lugar Konan',
  cruces + '𝗖𝗔𝗠𝗣𝗘𝗢𝗡: ANA'];
for (const t of si) ok(tieneCampeon(t), 'sí: ' + t.replace(cruces, '…').replace(/\n/g, ' / ').slice(0, 80));

console.log('\n🏁 cuándo se va\n');
const D = (o) => decidirFin({ llaveVista: true, ...o }).que;
ok(D({ quieta: true, rapeando: true }) === 'seguir', 'WOF, 25/12: la llave quieta 40 min, sin campeón y rapeando: se queda');
ok(D({ quieta: true }) === 'pausar' && D({ quieta: true, rapeando: true, vacia: true }) === 'pausar', 'sin nadie rapeando, o vacía: sale y espera, como antes');
ok(D({ quieta: true, rapeando: true, cerrada: true }) === 'terminar', 'con campeón, lo que sigue es un cypher: termina, como antes');
ok(decidirFin({ llaveVista: true, quieta: true, rapeando: true, aviso: { tipo: 'cancelado' } }).que === 'terminar', '«se cancela» manda sobre todo');

console.log('\n👂 la reconexión, con el código de index.js y una llamada de mentira\n');
{
  // index.js no se puede importar (arranca el bot): se toman sus tres métodos tal cual están escritos
  const src = fs.readFileSync(new URL('./index.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const metodo = (n) => { const i = src.search(new RegExp('^  (?:async )?' + n + '\\(', 'm')); return src.slice(i, src.indexOf('\n  }\n', i) + 5); };
  let ahora = 0;
  const log = [];
  const largo = (s) => Math.round(s / 60) + ' min';
  const G = new Function('performance', 'tocaReconectar', 'anotar', 'largo', `return class { ${['revisarOido', 'vuelveAOir', 'reconectar'].map(metodo).join('\n')} }`)(
    { now: () => ahora }, tocaReconectar, (x) => log.push(x), largo);
  const persona = (mudo, bot = false) => ({ user: { bot }, voice: { selfMute: mudo, serverMute: false } });
  const nueva = (miembros, anda = () => true) => {
    const g = new G();
    const canal = { id: 'c', members: new Map(miembros.map((m, i) => [i, m])) };
    Object.assign(g, { guild: { name: 'X', channels: { cache: new Map([['c', canal]]) } }, canal, subs: new Map([['1', { destroy() { g.sueltas = (g.sueltas || 0) + 1; } }]]),
      oyo: 1, sordaN: 0, sordaT: 0, sordaMs: null, sordas: [], volviendo: false, cerrando: false, pausa: null, cierres: 0, entradas: 0, ms: () => ahora });
    const con = () => ({ state: { status: 'ready', networking: { state: { code: 4 } } }, destroy() { g.cierres++; } });
    g.con = con();
    g.conectar = async () => { g.entradas++; if (!anda()) throw new Error('no entra'); g.con = con(); g.oyo = ahora; };
    return g;
  };
  const gente = [persona(false), persona(false), persona(true), persona(false, true)];
  const a = nueva(gente);
  ahora = 100000; a.revisarOido();
  ok(!a.entradas, 'a los 100 s sin audio, todavía no');
  ahora = 130000; a.revisarOido(); a.revisarOido(); await null; await null; await null;
  ok(a.entradas === 1 && a.cierres === 1 && a.sueltas === 1 && !a.volviendo, 'a los 130 s cierra la vieja, suelta los flujos y entra una sola vez');
  ok(/130 s sin un paquete de nadie con 2 micrófonos abiertos \(ready, red 4/.test(log[0]), 'y anota en qué estaba la conexión: ' + log[0]);
  a.vuelveAOir(ahora = 133000);
  ok(a.sordas.length === 1 && a.sordas[0][0] <= 1 && a.sordas[0][1] === 133000 && a.sordaN === 0 && a.sordaMs === null, 'al volver el audio queda anotado el rato sordo entero, desde el último paquete');
  const b = nueva(gente, () => false);
  ahora = 130000; b.revisarOido(); for (let i = 0; i < 5; i++) await null;
  ahora = 200000; b.revisarOido(); for (let i = 0; i < 5; i++) await null;
  ok(b.entradas === 1, 'si no pudo entrar, no insiste en cada vuelta');
  ahora = 380000; b.revisarOido(); for (let i = 0; i < 5; i++) await null;
  ok(b.entradas === 2 && b.sordaMs <= 1, 'y prueba de nuevo a los 4 min, sin perder desde cuándo está sorda');
  const c = nueva([persona(false), persona(true), persona(false, true)]);
  ahora = 9e6; c.revisarOido();
  const d = nueva(gente); d.pausa = {}; d.revisarOido();
  ok(!c.entradas && !d.entradas, 'con un solo micrófono abierto, o en pausa, no hace nada');
  const e = nueva(gente);
  ahora = 130000; e.revisarOido(); e.cerrando = true; for (let i = 0; i < 5; i++) await null;
  ok(e.cierres === 2, 'si terminó mientras volvía a entrar, la conexión nueva también se cierra');
  ok(textoSorda([], largo) === '' && textoSorda([[0, 4272000]], largo).includes('1 vez: 71 min'), 'y la entrega lo dice');
}
console.log(mal ? `\n❌ ${mal} mal\n` : '\n✅ todo bien\n');
process.exit(mal ? 1 : 0);
