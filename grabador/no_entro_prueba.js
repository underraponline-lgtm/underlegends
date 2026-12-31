// 🧪 Por qué no entró (no_entro.js), sin red. Los nombres son inventados.
//
//     node grabador/no_entro_prueba.js
import { NoEntro, LlavesDelChat, pareceLlave, cruceSolo, textoNoEntro, CIERRE_MIN, MOTIVOS } from './no_entro.js';

let mal = 0;
const ok = (c, que, det = '') => { console.log((c ? '  ✅ ' : '  ❌ ') + que + (c ? '' : '   ' + JSON.stringify(det))); if (!c) mal++; };
const G = '900000000000000001', C = '910000000000000001', M = 60000, T = 1766700000000;
const hora = (d) => d.toISOString().slice(11, 16);

console.log('\n🚪❔ por qué no entró\n');
let x = new NoEntro();
for (let k = 0; k < 20; k++) x.mira(G, { senal: 'llave', motivo: 'poca_gente', n: k === 7 ? 2 : 1, canal: C }, T + k * M);
ok(x.cerrados(T + 25 * M).length === 0, 'mientras puede seguir, no dice nada');
let r = x.cerrados(T + (20 + CIERRE_MIN) * M);
ok(r.length === 1 && r[0].motivo === 'poca_gente' && r[0].n === 2 && r[0].canal === C, 'terminó y nunca entró: un renglón, con el motivo', r);
ok(x.cerrados(T + 99 * M).length === 0, 'una sola vez');
const t = textoNoEntro(r[0], 'Servidor', hora);
ok(t.startsWith(`❔ **No entré a grabar** · Servidor (${G}) · <#${C}> · de `) && t.includes('como mucho 2 personas'), 'el renglón de Logs', t);
x = new NoEntro();
for (let k = 0; k < 5; k++) x.mira(G, { senal: 'llave', motivo: 'corto', n: 5, canal: C }, T + k * M);
x.fuera(G, T + 5 * M);
x.mira(G, { senal: 'llave', motivo: 'poca_gente', n: 1, canal: C }, T + 50 * M / 5);
ok(x.cerrados(T + 200 * M).length === 0, 'si entró (o la falla ya se avisó), no dice nada aunque la llave siga viva un rato');
x = new NoEntro();
for (let k = 0; k < 30; k++) x.mira(G, { senal: 'anuncio', motivo: 'sin_llamada', n: 0 }, T + k * M);
ok(x.cerrados(T + 200 * M).length === 0, 'un anuncio al que no fue nadie no es una grabación perdida');
x = new NoEntro();
x.mira(G, { senal: '', motivo: 'poca_gente', n: 1 }, T);
ok(x.m.size === 0, 'sin señal de evento no se anota');
ok(Object.values(MOTIVOS).every((f) => typeof f(3) === 'string'), 'todos los motivos se dicen');

console.log('\n📡 la llave en cualquier canal\n');
const LL = '# 𝗢𝗖𝗧𝗔𝗩𝗢𝗦\nAnavera 🇦🇷 vs Betov 🇲🇽\nCarito 🇨🇱 vs Dariel 🇵🇪\nElian 🇨🇴 vs Fermin 🇻🇪\nGael 🇺🇾 vs Hernan 🇪🇨\n# CUARTOS\n';
ok(pareceLlave(LL), 'cuatro cruces');
ok(pareceLlave('**SEMIFINAL**\n<@700000000000000001> 🆚 <@700000000000000002>\n<@700000000000000003> 🆚 <@700000000000000004>\n**FINAL**\n¿? vs ¿?'), 'dos cruces y dos rondas, con menciones');
for (const [que, s] of [['un cruce suelto', 'Hoy a las 8 la gran final: Anavera 🇦🇷 vs Betov 🇲🇽, no se la pierdan, va a estar buenísima'],
  ['el anuncio con el formato', '# TORNEO 1VS1\nOctavos: 4x4\nCuartos: 8x8\nSemifinal: temática\nFinal: libre\nInscripciones abajo, 16 cupos'],
  ['la charla', 'uh qué buena la final de ayer, mejor que la semifinal, el vs de Betov fue tremendo de verdad']]) ok(!pareceLlave(s), que + ' no es una llave');
const ch = new LlavesDelChat();
ok(!ch.recibir({ guildId: G, author: { id: 'yo' }, content: LL, createdTimestamp: T }, 'yo') && ch.recibir({ guildId: G, author: { id: 'a' }, content: LL, createdTimestamp: T }, 'yo'),
  'la de ULAYA no cuenta; la de otro sí');
const g = new Set(), viva = new Set(), ed = new Map([[G, T + 9]]);
ch.sumar(g, viva, ed, { entrarMin: 45, llaveH: 3 }, T + 10 * M);
ok(g.has(G) && viva.has(G) && ed.get(G) === T + 9, 'cuenta como llave viva, y lo más nuevo del vigía manda');
const v2 = new Set();
ch.sumar(new Set(), v2, new Map(), { entrarMin: 45, llaveH: 3 }, T + 50 * M);
ok(!v2.has(G), 'a los 45 min ya no hace entrar');
ch.sumar(new Set(), new Set(), new Map(), { entrarMin: 45, llaveH: 3 }, T + 200 * M);
ok(ch.m.size === 0, 'y a las 3 h se olvida');

console.log('\n⚔️ el evento sin llave: un cruce por mensaje\n');
ok(cruceSolo('# ANAVERA VS BETOV') && cruceSolo('betov 🇲🇽 🆚 Anavera 🇦🇷') === cruceSolo('# ANAVERA VS BETOV'), 'un cruce, en cualquier orden');
ok(cruceSolo('<@700000000000000001> <:VS:700000000000000009> <@700000000000000002>'), 'con menciones y el vs del servidor');
for (const s of ['¿Anavera vs Betov?', 'hoy mi equipo contra el tuyo, va a estar bueno el vs de la noche eh', 'a vs b vs c', 'vs Betov', 'mira https://x.y/a vs b'])
  ok(!cruceSolo(s), 'no es un cruce: ' + s);
const V = '920000000000000001', msj = (content, min, canal = V, name = '🗳️╏veredictos') => ({ guildId: G, channelId: canal, channel: { id: canal, name },
  author: { id: 'a' }, content, createdTimestamp: T + min * M });
let e = new LlavesDelChat();
ok(!e.recibir(msj('# ANAVERA VS BETOV', 0)) && !e.recibir(msj('# Betov vs Anavera', 1)), 'uno solo (o el mismo repetido) no es un evento');
ok(e.recibir(msj('# CARITO VS DARIEL', 3)) && e.m.get(G) === T + 3 * M, 'el segundo cruce distinto, sí');
ok(e.recibir(msj('# ELIAN VS FERMIN', 40)) && e.m.get(G) === T + 40 * M, 'y después cada uno lo sostiene, aunque una batalla tarde');
ok(!e.recibir(msj('# GAEL VS HERNAN', 100)), 'una hora sin cruces: se empieza de nuevo');
e = new LlavesDelChat();
ok(!e.recibir(msj('Boca vs River', 0, V, '💬・chat-general')) && !e.recibir(msj('Messi vs Cristiano', 1, V, '💬・chat-general')), 'en un chat general es charla');
ok(!e.recibir(msj('# ANAVERA VS BETOV', 0)) && !e.recibir(msj('# CARITO VS DARIEL', 1, '920000000000000002')), 'en dos canales distintos no se suman');
// 🔑 los formatos que se le escapaban (30/12/2026): el emoji que dice «versus», dos con bandera y un ❄️ en medio, y el «vs» solo en su renglón
const V1 = '# •| COPA |•\n# 🪬 ••• CUARTOS ••• 🪬\n' + [['ANAVERA', 'BETOV'], ['CARITO', 'DARIEL'], ['ELIAN', 'FERMIN'], ['GAEL', 'HERNAN']]
  .map(([x, y]) => `『${x}🇻🇪』<:versus_:1532963447556407317>『${y}🇵🇪』`).join('\n');
ok(pareceLlave(V1), 'el emoji «versus_» de DDF');
ok(pareceLlave('`[ CUARTOS DE FINAL ]`\n⌞Anavera🇦🇷⌝   ❄️   ⌞Betov🇨🇱⌝\n⌞Carito🇲🇽⌝   ❄️   ⌞Dariel🇦🇷⌝\n⌞Elian🇨🇴⌝   ❄️   ⌞Fermin🇦🇷⌝'), 'dos con bandera y un ❄️ en medio');
ok(pareceLlave('🏆 CUARTOS DE FINAL\nBATALLA 1\nanavera\n   VS\nbetov\nBATALLA 2\ncarito\n   VS\ndariel\nBATALLA 3\nelian\nVS\nfermin'), 'el «VS» solo en su renglón');
ok(!pareceLlave('INSCRITOS para los cuartos de final de hoy:\n1. Anavera 🇦🇷\n2. Betov 🇨🇱\n3. Carito 🇲🇽\n4. Dariel 🇦🇷\n5. Elian 🇨🇴'), 'la lista de inscritos no es una llave');
ok(!pareceLlave('Mañana compiten todos los países de la comunidad:\nArgentina 🇦🇷 y Chile 🇨🇱\nMéxico 🇲🇽 y Perú 🇵🇪\nCuba 🇨🇺 y Panamá 🇵🇦'), 'sin una ronda, los pares de banderas tampoco');
// 🛟 y sin vigía también se suman: con el bot caído es cuando más hacen falta (el 28/12 se perdió un evento así)
const fsx = await import('node:fs');
const cae = fsx.readFileSync(new URL('./index.js', import.meta.url), 'utf8').split("'⚠️ el vigía no contestó:'")[1].split('vigiaNoContesto()')[0];
ok(/llavesChat\.sumar\(vivo\.g, vivo\.viva, vivo\.ed/.test(cae), 'cuando el vigía no contesta, valen las llaves del chat');
console.log(mal ? `\n❌ ${mal} mal\n` : '\n✅ todo bien\n');
process.exit(mal ? 1 : 0);
