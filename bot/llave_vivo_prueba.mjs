// LA LLAVE EN VIVO DE LA PÁGINA, CONTRA EL LECTOR DE PYTHON.
//
//     node bot/llave_vivo_prueba.mjs
//
// 🔑 EL CONTRATO: `bot/llaves_casos.json` guarda llaves reales y las rondas
// que `escuchar.rondas_de(traducir(plano(t)))` saca de cada una. Esto
// comprueba que `bot/paginas/llave_vivo.js` saque exactamente lo mismo. Lo
// corre CI junto con `python bot/llaves_casos.py --auto`: si se toca un lado
// solo, se pone rojo el otro. Ver el encabezado de `bot/llaves_casos.py`.
//
// ⚠️ SE CARGA EN UN CONTEXTO APARTE (`vm`), como un <script> más: el archivo
// es de la página, no un módulo, y así se prueba el mismo que se sirve.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
// en el Worker `crypto` es global; en Node 18 no (la clave del ciclo lo usa)
if (!globalThis.crypto) globalThis.crypto = webcrypto;

const aqui = dirname(fileURLToPath(import.meta.url));
const ctx = {};
vm.createContext(ctx);
vm.runInContext(readFileSync(join(aqui, 'paginas', 'llave_vivo.js'), 'utf8'), ctx);
const LV = ctx.LlaveVivo;
let mal = 0;
const ok = (que, bien, detalle) => {
  if (!bien) mal++;
  console.log(`   ${bien ? '✅' : '🔴'} ${que}${!bien && detalle ? `\n      ${detalle}` : ''}`);
};
const js = (x) => JSON.stringify(x);

console.log('\n1 · las rondas, contra Python (bot/llaves_casos.json)\n');
const { casos } = JSON.parse(readFileSync(join(aqui, 'llaves_casos.json'), 'utf8'));
for (const c of casos) {
  const r = LV.rondasDe(LV.traducir(LV.plano(c.texto)));
  ok(c.que, js(r) === js(c.rondas), `JS:     ${js(r).slice(0, 300)}\n      Python: ${js(c.rondas).slice(0, 300)}`);
}

// 🔍 QUIÉN PASÓ, CONTRA PYTHON (auditoría de los lectores, 19/11/2026, punto 32): la lista `ganadores` guarda lo que
// `escuchar.resolver()` dice de cada llave sin contexto —el parecido, el robado, el nombre que crece, el revivido y la
// negrita—, y la página tiene que decir lo mismo. Sin el tercer puesto, que el podio de Python arma aparte
console.log('\n1b · quién pasó, contra Python (bot/llaves_casos.json, `ganadores`)\n');
const { ganadores: casosG = [] } = JSON.parse(readFileSync(join(aqui, 'llaves_casos.json'), 'utf8'));
const pasanN = (n) => { const m = /pasan (\d+)/.exec(n || ''); return m ? +m[1] : 0; };
const quienPasa = (t) => {
  const tt = LV.traducir(LV.plano(t));
  return JSON.parse(js(LV.resolver(LV.rondasDe(tt), tt))).filter((R) => R[0] !== 'TERCER LUGAR')
    .flatMap((R) => R[1].map((x) => [R[0], x[0], x[1] || '', pasanN(x[2])]));
};
ok('hay casos de quién pasó', casosG.length >= 10, String(casosG.length));
for (const c of casosG) {
  const r = quienPasa(c.texto);
  const malas = c.batallas.map((x, k) => (js(x) === js(r[k]) ? '' : `Python ${js(x)} · JS ${js(r[k])}`)).filter(Boolean);
  ok(c.que, r.length === c.batallas.length && !malas.length, `${r.length} de ${c.batallas.length} · ${malas.slice(0, 2).join(' | ').slice(0, 400)}`);
}

console.log('\n2 · lo que sólo hace la página: quién pasó, el campeón y el árbol\n');
const doom = '▪️ **⚖️[•CUARTOS DE FINAL•]📰**\n' +
  '▪️   [**FULLY🇨🇱&DXG🇲🇽**] 📰 [SCOT🇦🇷&TRRRR🇯🇲]\n' +
  '▪️   [**SNOW🇨🇴&VELATZ🇨🇱**] ⚖️ [CRONOX🇨🇱&KUNI🇦🇷]\n' +
  '▪️**📰[•SEMI - FINAL•]⚖️**\n' +
  '▪️   [**FULLY🇨🇱**&DXG🇲🇽] ⚖️ [**SNOW🇨🇴**&VELATZ🇨🇱]\n' +
  '▪️**👨🏻‍⚖️[•GRAN - FINAL•]🔚**\n' +
  '▪️   [FULLY🇨🇱&SNOW🇨🇴] 📰 [MAKMA🇻🇪&PRRR🇦🇴]\n' +
  '👨🏻‍⚖️ 𝄆 **__CAMPEÓN:__** @Fully🇨🇱&@Snow🇨🇴\n';
const L = LV.aLlave({ id: '9', canal: '8', g: '7', sv: 'FFA', pub: 0, ed: 0, texto: doom });
const R = (n) => (L && L.rondas.filter((x) => x.r === n)[0]) || { b: [] };
ok('la semi donde pasa uno de cada equipo: los que pasan contra los que no',
  js(R('Semifinales').b[0].slice(0, 2)) === js([['FULLY🇨🇱, SNOW🇨🇴', 'DXG🇲🇽, VELATZ🇨🇱'], 'FULLY🇨🇱, SNOW🇨🇴']),
  js(R('Semifinales').b[0]));
ok('los cuartos: pasan los que aparecen en la semi',
  R('Cuartos').b.map((b) => b[1]).join(' | ') === 'FULLY🇨🇱, DXG🇲🇽 | SNOW🇨🇴, VELATZ🇨🇱',
  R('Cuartos').b.map((b) => b[1]).join(' | '));
ok('el campeón, de la línea CAMPEÓN escrita con las menciones ya como nombres',
  R('Final').b[0][1] === 'FULLY🇨🇱, SNOW🇨🇴' && L.terminada, js(R('Final').b[0]));
ok('el árbol: la semi viene de los dos cuartos', js(R('Semifinales').b[0][3]) === js([0, 1]),
  js(R('Semifinales').b[0][3]));
ok('la ronda que se juega, en una llave sin final', LV.aLlave({ id: '1', texto:
  '# COPA\n`[ CUARTOS ]`\n⌞A1⌝ 🆚 ⌞B1⌝\n⌞C1⌝ 🆚 ⌞D1⌝\n`[ SEMIFINALES ]`\n⌞A1⌝ 🆚 ⌞C1⌝\n' }).enJuego === 'Semifinales');
ok('el SUB-CAMPEÓN nunca es el campeón',
  LV.lineaCampeon('SUB-CAMPEÓN: Pollo\nCAMPEÓN: Hassan') === 'Hassan' &&
  LV.lineaCampeon('SUB-CAMPEÓN: Pollo') === '');
// 👥 LA MANIJA Y NUEVA ERA VOL.1 (CH, 29/09/2026, #569) recortada: «Number 🇺🇾» y «Number 🇻🇪» pelean dos octavos y en
// cuartos sigue el uruguayo. Como `escuchar._sigue_con_su_bandera()` (revisión del 20/11/2026): el octavo del veneco no
// lo gana él. En FFA no se separa (Six, #593), y sin servidor tampoco
{
  const mj = '# MANIJA Y NUEVA ERA VOL.1\n[OCTAVOS DE FINAL]\n[Blitz 🇵🇪 ] 🆚 [Number 🇺🇾  ] 🆚 [Iguana 🇵🇪]\n' +
    '[ Number 🇻🇪 ] 🆚 [el familiar ] 🆚 [Xclusivo 🇻🇪  ]\n[Snow 🇨🇴 ] 🆚 [NC 🇪🇬 ]\n[Soul B 🇨🇱 ] 🆚 [Cronox 🇨🇱 ]\n' +
    '[CUARTOS DE FINAL]\n[ Number 🇺🇾 ] 🆚 [Makma 🇻🇪]\n[Snow 🇨🇴 ] 🆚 [Soul b 🇨🇱]\n[LA FINAL]\n[Makma 🇻🇪] 🆚 [Soul b 🇨🇱]\n' +
    'CAMPEÓN: Soul b 🇨🇱\n';
  const oct = (sv) => {
    const x = LV.aLlave({ id: '1', sv: sv, texto: mj });
    return x ? x.rondas.filter((R) => R.r === 'Octavos')[0].b.slice(0, 2).map((b) => b[1]) : null;
  };
  ok('MANIJA (#569, CH): «Number 🇺🇾» gana su octavo y «Number 🇻🇪» no gana el suyo por la bandera de cuartos',
    js(oct('CH')) === js(['Number 🇺🇾', '']), js(oct('CH')));
  ok('… y en FFA, o sin servidor, la bandera no separa: como antes, pasan los dos',
    js(oct('FFA')) === js(['Number 🇺🇾', 'Number 🇻🇪']) && js(oct('')) === js(['Number 🇺🇾', 'Number 🇻🇪']),
    js([oct('FFA'), oct('')]));
}
// VERSO ELITE MATS (CH, 15/11/2026): «PRIMER LUGAR», como `escuchar.CAMPEON`
ok('«PRIMER LUGAR» es la línea del campeón', LV.lineaCampeon('PRIMER LUGAR: Hassan') === 'Hassan',
  LV.lineaCampeon('PRIMER LUGAR: Hassan'));
ok('el nombre del evento, sin el subrayado de Discord',
  LV.titulo('## __ ↱<:x:1> • AGREEMENT: DOOMSDAY V.1 • <:x:1>↲__\n▪️ **[CUARTOS]**') === 'AGREEMENT DOOMSDAY V.1',
  LV.titulo('## __ ↱<:x:1> • AGREEMENT: DOOMSDAY V.1 • <:x:1>↲__\n▪️ **[CUARTOS]**'));
const partes = LV.unirPartidas([
  { id: '1553600767699583098', canal: 'c', autor: 'a', pub: 1000, ed: 2000,
    texto: '───● **SEMIFINAL** ●───\n●[ MCO ] <:ins:6> [ ZIGNOS ]\n───● **FINAL** ●───\n●[ ZIGNOS ] <:ins:6> [ JUANPA ]' },
  { id: '1553600655443107882', canal: 'c', autor: 'a', pub: 900, ed: 900,
    texto: '# SNAKE INSIGNIA\n───● **CUARTOS** ●───\n●[ MCO ] <:ins:6> [ PROSU ]' },
]);
ok('la llave partida en dos mensajes es una', partes.length === 1 && partes[0].id === '1553600655443107882' &&
  partes[0].rs.map((r) => r[0]).join(',') === 'CUARTOS,SEMIFINALES,FINAL', js(partes.map((p) => p.rs.map((r) => r[0]))));
// 🔴 DESGRACIAS EN TOKYO VOL 34 2vs2 (FFA, 22/11/2026): la llave de OTRO servidor, publicada entre las dos mitades, partía
// la de FFA en dos —la segunda mitad se comparaba con ella—, y el podio, que venía después, tampoco se pegaba. El vigía y
// la página le pasan a `unirPartidas()` los mensajes de todos los servidores juntos
{
  const vol34 = [
    { id: '1574194714201292932', canal: 'ffa', sv: 'FFA', autor: 'l3wito', pub: 1000, ed: 1000,
      texto: '**__ ↱ | DESGRACIAS EN TOKYO VOL 34 2vs2 | ↲__**\n**[•OCTAVOS DE FINAL•]**\n' +
        '▪️ [NC + ORIGI] 🆚 [SANKABEL + AREZ]\n▪️ [OJO + CYK] 🆚 [ZIGNOS + NEO]\n' +
        '▪️ [REVO + QUASIMOTO] 🆚 [SIX + LZZ]\n▪️ [BLITZ + GUS] 🆚 [PARK JI SUNG + RIZAS]' },
    { id: '1574197456017563830', canal: 'otro', sv: 'CH', autor: 'benji', pub: 2000, ed: 2000,
      texto: '# VERSO STYLE\n**CUARTOS DE FINAL**\n[ NXUZ ] 🆚 [ ORIUZ ]\n[ TEO ] 🆚 [ DIOS ]\n' +
        '**SEMIFINALES**\n[ NXUZ ] 🆚 [ DIOS ]' },
    { id: '1574200967283482695', canal: 'ffa', sv: 'FFA', autor: 'l3wito', pub: 3000, ed: 3000,
      texto: '▪️**[•CUARTOS DE FINAL•]**\n▪️ [NC + ORIGI] 🆚 [NEO + ZIGNOS]\n▪️ [SIX + LZZ] 🆚 [RIZAS + PARK JI SUNG]\n' +
        '▪️**[•FINAL•]**\n▪️ [NC + ORIGI] 🆚 [SIX + LZZ]' },
    { id: '1574243761922379787', canal: 'ffa', sv: 'FFA', autor: 'l3wito', pub: 4000, ed: 4000,
      texto: '𝄆 CAMPEÓN: SIX + LZZ\n𝄆 SUB-CAMPEÓN: NC + ORIGI' },
  ];
  const bs = LV.unirPartidas(vol34);
  const ffa = bs.filter((b) => b.canal === 'ffa');
  const L34 = ffa.length === 1 ? LV.aLlave(ffa[0]) : null;
  ok('la llave de otro servidor publicada en el medio no parte la de FFA: una sola, con sus tres rondas y el campeón',
    bs.length === 2 && ffa.length === 1 && ffa[0].rs.map((r) => r[0]).join(',') === 'OCTAVOS,CUARTOS,FINAL'
      && L34 && L34.terminada && L34.rondas[L34.rondas.length - 1].b[0][1] === 'SIX, LZZ',
    js(bs.map((b) => [b.canal, b.rs.map((r) => r[0])])));
  ok('… y la del otro servidor sigue siendo la suya', bs.some((b) => b.canal === 'otro' && b.rs.length === 2));
}
// 🔴 FFA WORLD CUP (27/09/2026): la final con los dos en negrita y el campeón
// en un tercer mensaje, sólo el podio. Es el mismo caso que `escuchar.py`.
const wc = [
  { id: '1553929267509727264', canal: 'c', autor: 'a', pub: 1000, ed: 1000,
    texto: '# FFA WORLD CUP\n# OCTAVOS\n[NC🇦🇫] 🆚 [**FULLY🇨🇱**]\n[**SNOW🇨🇴**] 🆚 [MAKMA🇻🇪]\n' +
      '[ABYSSUS🇵🇦] 🆚 [**MOLUSCO🇦🇷**]\n[PICHULITA🇦🇷] 🆚 [**EZEE🇦🇷**]' },
  { id: '1553937058337398886', canal: 'c', autor: 'a', pub: 2000, ed: 2000,
    texto: '# SEMI FINAL\n[**FULLY🇨🇱**] 🆚 [MOLUSCO🇦🇷]\n[**SNOW🇨🇴**] 🆚 [EZEE🇦🇷]\n' +
      '# FINAL\n[**FULLY🇨🇱**] 🆚 [**SNOW🇨🇴**]' },
  { id: '1553966185043853344', canal: 'c', autor: 'a', pub: 3000, ed: 3000,
    texto: '│ CAMPEÓN: **FULLY🇨🇱** @FULLY\n│ SUBCAMPEÓN: SNOW🇨🇴 @Snow\n│ TERCER LUGAR: 🇦🇷EZEE @Ezee' },
];
const bwc = LV.unirPartidas(wc);
const lwc = bwc.length === 1 ? LV.aLlave(bwc[0]) : null;
const fwc = lwc && lwc.rondas.filter((x) => x.r === 'Final')[0];
ok('el podio en su propio mensaje se pega a su llave, y dice el campeón',
  bwc.length === 1 && fwc && fwc.b[0][1] === 'FULLY🇨🇱' && lwc.terminada, js(bwc.map((b) => b.id)));
ok('un podio que no nombra a un finalista no se pega',
  LV.unirPartidas([wc[0], wc[1], Object.assign({}, wc[2], { texto: wc[2].texto.replace(/FULLY/g, 'OTRO') })]).length === 2);
ok('ni a una llave que no llegó a la final', LV.unirPartidas([wc[0], wc[2]]).length === 2);
// 🔢 BACKTIME (FFA, 25/11/2026): un mensaje por ronda, los cuartos SIN título y con «🏆 8 PARTICIPANTES» al pie, y entre
// octavos y cuartos un «SUPLENTE» del organizador y un «@everyone» de otro. Es el mismo caso que `escuchar.py`
{
  const bt = [
    { id: '1575333861020405784', canal: 'ffa', sv: 'FFA', autor: 'julda', pub: 1000, ed: 1000,
      texto: '🏆 OCTAVOS DE FINAL\n\n⚔️ BATALLA 1\n🇨🇳 Monet 🆚 🇵🇪 geremy\n\n⚔️ BATALLA 2\n🇹🇭 LALOX 🆚 🇺🇾 gus\n\n' +
        '⚔️ BATALLA 3\n🇱🇷 Sebita 🆚 🇺🇾 HJT\n\n⚔️ BATALLA 4\n🇲🇦 Drexx 🆚 🇨🇱 kochi\n\n' +
        '⚔️ BATALLA 5\n🇵🇪 AbrahamSRRL 🆚 🇪🇨 Black D-mon\n\n⚔️ BATALLA 6\n🇲🇽 Dios 🆚 🇲🇽 Leonar-T' },
    { id: '1575334031594225827', canal: 'ffa', sv: 'FFA', autor: 'julda', pub: 1100, ed: 1100, texto: 'SUPLENTE: 🇻🇪 onzas.s\nAriaxer 🇦🇷' },
    { id: '1575334477369049281', canal: 'ffa', sv: 'FFA', autor: 'gocho', pub: 1200, ed: 1200, texto: '@everyone' },
    { id: '1575349813971517681', canal: 'ffa', sv: 'FFA', autor: 'julda', pub: 2000, ed: 2000,
      texto: '⚔️ BATALLA 1\n🇨🇳 Monet 🆚 🇪🇨 Black D-mon\n\n⚔️ BATALLA 2\n🇺🇾 Gus 🆚 🇲🇽 Dios\n\n' +
        '⚔️ BATALLA 3\n🇱🇷 Sebita 🆚 Drex\n\n🏆 8 PARTICIPANTES\n🔥 4 CLASIFICADOS A SEMIFINALES' },
    { id: '1575355385399873650', canal: 'ffa', sv: 'FFA', autor: 'julda', pub: 3000, ed: 3000,
      texto: '⚔️ SEMIFINAL 1\n🔥 Raxo 🆚 Dios\n\n⚔️ SEMIFINAL 2\n🔥 Drex 🆚 Monet' },
    { id: '1575358392514642024', canal: 'ffa', sv: 'FFA', autor: 'julda', pub: 4000, ed: 4000,
      texto: '👑 GRAN FINAL\n\n🔥 🇲🇽 DIOS\n        🆚\n🔥 🇨🇳 MONET' },
  ];
  const conRs = LV.unirPartidas(bt).filter((b) => b.rs.length);
  ok('la ronda en su propio mensaje y SIN título se pega con el suyo, salteando lo que no es llave, y «SEMIFINAL 1» y «2» son una ronda (Backtime)',
    conRs.length === 1 && conRs[0].rs.map((r) => r[0]).join(',') === 'OCTAVOS,CUARTOS,SEMIFINALES,FINAL'
      && conRs[0].rs[1][1].length === 3 && !LV.lineaCampeon(LV.traducir(LV.plano(conRs[0].texto))),
    js(LV.unirPartidas(bt).map((b) => [b.id, b.rs.map((r) => r[0])])));
  ok('… pero no la de OTRO autor',
    LV.unirPartidas(bt.slice(0, 3).concat([Object.assign({}, bt[3], { autor: 'otro' })])).filter((b) => b.rs.length > 1).length === 0);
}
// 🔑 LA DOBLE ELIMINACIÓN DE FFA (07/10/2026): la de perdedores, en OTRO mensaje de OTRA persona, dos segundos después.
// Se parte el texto del contrato en sus dos mensajes y se vuelve a juntar
{
  const dob = casos.find((c) => /Doble Eliminación Vol\. 2/.test(c.que));
  const corte = dob.texto.indexOf('`[ Lost Bracket 1st round ]`');
  const dos = LV.unirPartidas([
    { id: '1557580309124485192', canal: 'c', sv: 'FFA', autor: 'uno', pub: 1000, ed: 1000, texto: dob.texto.slice(0, corte) },
    { id: '1557580319803318406', canal: 'c', sv: 'FFA', autor: 'otro', pub: 3000, ed: 3000, texto: dob.texto.slice(corte) },
  ]);
  const Ld = dos.length === 1 ? LV.aLlave(dos[0]) : null;
  const gan = Ld ? [].concat(...Ld.rondas.map((R) => R.b.map((x) => x[1]))) : [];
  ok('doble eliminación: la de perdedores de OTRA persona se pega, y los octavos ya tienen ganador',
    dos.length === 1 && Ld.rondas.some((R) => /perdedores/i.test(R.r))
      && gan.slice(0, 7).join() === ['NC🇦🇷', 'DELUX🇦🇷', 'MOLUSCO🇦🇷', 'DYZZ🇨🇱', 'MAKMA🇻🇪', 'ERIK🇦🇷', 'LITKUNAI🇨🇴'].join(),
    dos.length + ' bloque(s) · ' + gan.slice(0, 8).join(', '));
  // y suelta, lejos en el tiempo, no
  ok('… pero no si sale media hora después',
    LV.unirPartidas([
      { id: '1', canal: 'c', autor: 'uno', pub: 1000, ed: 1000, texto: dob.texto.slice(0, corte) },
      { id: '2', canal: 'c', autor: 'otro', pub: 1000 + 31 * 60000, ed: 1000 + 31 * 60000, texto: dob.texto.slice(corte) },
    ]).length === 2);
}
// 🔑 LO QUE EL CICLO YA SABÍA Y LA PÁGINA NO (28/09/2026), medido sobre las 74
// llaves reales guardadas: el campeón que no engancha, y la cuenta de gente.
const fin = (t) => { const x = LV.aLlave({ id: '1', texto: t }); return x && x.rondas[x.rondas.length - 1].b[0][1]; };
const semis = '# COPA\n`[ SEMIFINALES ]`\n⌞PRR 🇦🇴⌝ 🆚 ⌞ZETA⌝\n⌞SEBITA 🇱🇷⌝ 🆚 ⌞OMEGA⌝\n`[ FINAL ]`\n⌞PRR 🇦🇴⌝ 🆚 ⌞SEBITA 🇱🇷⌝\n';
ok('el campeón con otro alias lo dice el SUB-CAMPEÓN: el otro lado (DESGRACIAS EN TOKYO VOL 11)',
  fin(semis + '# 🥇 𝄆 CAMPEÓN: JOVEN ALA 🇦🇴\n🥈 𝄆 SUB-CAMPEÓN: SEBITA 🇱🇷') === 'PRR 🇦🇴',
  fin(semis + '# 🥇 𝄆 CAMPEÓN: JOVEN ALA 🇦🇴\n🥈 𝄆 SUB-CAMPEÓN: SEBITA 🇱🇷'));
ok('pero no si la línea del segundo nombra a los dos',
  fin(semis + 'CAMPEÓN: JOVEN ALA\nSUB-CAMPEÓN: [SEBITA] [PRR]') === '');
ok('el equipo campeón partido en dos renglones (EL RAP FECHA 5)',
  fin('# COPA\n`[ FINAL ]`\n⌞makma + tam⌝ 🆚 ⌞Hassan🇪🇬 + Neo🇦🇷(pollo)⌝\n' +
    '**__CAMPEON:__**Hassan🇪🇬 +\nNeo🇦🇷(pollo)\n**__SUBCAMPEON: __**makma + tam') === 'Hassan🇪🇬, Neo🇦🇷');
// (pollo) es el pokémon pegado al equipo: no es parte del campeón (Dlx, 08/10/2026, `escuchar.sin_refuerzos()`)
ok('y el nombre en el renglón de abajo, nunca el del segundo',
  fin(semis + 'CAMPEÓN DEL TORNEO 🏆\nSEBITA 🇱🇷') === 'SEBITA 🇱🇷' &&
  fin(semis + 'CAMPEÓN 🏆 :\nSEGUNDO 🥈 : SEBITA') === '');
const cuenta = (t) => LV.aLlave({ id: '1', texto: t }).participantes;
ok('la gente sin el paréntesis: `gekto(chianluka+makma)` es una persona más las de adentro que no están',
  cuenta('# COPA\n`[ CUARTOS ]`\n⌞gekto(chianluka+makma)⌝ 🆚 ⌞nhp⌝\n⌞makma⌝ 🆚 ⌞luz⌝\n`[ FINAL ]`\n⌞gekto⌝ 🆚 ⌞makma⌝\n') === 5,
  cuenta('# COPA\n`[ CUARTOS ]`\n⌞gekto(chianluka+makma)⌝ 🆚 ⌞nhp⌝\n⌞makma⌝ 🆚 ⌞luz⌝\n`[ FINAL ]`\n⌞gekto⌝ 🆚 ⌞makma⌝\n'));
ok('y el que revive ocupa dos lugares de la primera ronda (COMPE DEL VACILE 1)',
  cuenta('# COPA\n`[ CUARTOS ]`\n⌞A⌝ 🆚 ⌞B⌝\n⌞C⌝ 🆚 ⌞D⌝\n⌞E⌝ 🆚 ⌞F⌝\n⌞C⌝ 🆚 ⌞G⌝\n') === 8);
// 🔑 el equipo con UN nombre en un 2VS2 (Dlx, 29/09/2026: «TEAM VENECIA no es un participante»)
const v16 = '# ▪️ [•CUARTOS DE FINAL•]\n▪️   [JOTA P 🇻🇪 + IGUANA 🇵🇪] 🆚 [TEAM VENECIA 🇲🇦 🇻🇪]\n' +
  '▪️   [27 🇺🇸 + PIYI 🇲🇽] 🆚 [SOUL B 🇨🇱 + CHAR 🇨🇴]\n▪️   [PARIA SIN REMEDIO 🇧🇲 + OASIS 🇨🇱] 🆚 [VANDU 🇨🇦 + MAKMA 🇻🇪]\n' +
  '▪️   [ELSOLAR 🇨🇴 + METORITO 🇲🇽] 🆚 [SNOW 🇨🇴 + NC 🇦🇷]\n';
const lv16 = LV.aLlave({ id: '1', texto: v16 });
ok('TEAM VENECIA va como equipo sin integrantes (`sin`), y cuenta dos para la escala',
  JSON.stringify(lv16.sin) === JSON.stringify(['TEAM VENECIA 🇲🇦 🇻🇪']) && lv16.participantes === 16,
  JSON.stringify([lv16.sin, lv16.participantes]));
ok('en un 1vs1 no hay equipos', !LV.aLlave({ id: '1', texto: '# CUARTOS\n[A] 🆚 [B]\n[C] 🆚 [D]\n' }).sin.length);
// 🔑 el lado de una letra (auditoría de los lectores, 19/11/2026, punto 4): RED BULL COLOMBIA (LKR, #597, 09/11/2026)
{
  const c597 = casos.find((x) => /#597/.test(x.que));
  const L597 = c597 ? LV.aLlave({ id: '1', texto: c597.texto }) : null;
  const pasan = (r) => ((L597 && L597.rondas.find((R) => R.r === r)) || { b: [] }).b.map((b) => b[1]).join(' | ');
  ok('RED BULL COLOMBIA (LKR, #597): «- L VS LIZENINN» cuenta, así que son 16 personas y no 14',
    !!L597 && L597.participantes === 16, js(L597 && L597.participantes));
  ok('… L pasa octavos y cuartos, Miniboy cae con L, y RICARD gana la semi contra L',
    pasan('Cuartos') === 'MAKMA | VANDU | RICARD | L' && pasan('Semifinales') === 'VANDU | RICARD',
    `${pasan('Cuartos')} · ${pasan('Semifinales')}`);
}
// 🔑 la misma mención en la ronda siguiente (auditoría de los lectores, 19/11/2026, punto 25): COMPE CHOP NUEVO CEO
// (CH, #656, 13/11/2026), con las menciones crudas —tapadas—, como llegan cuando el vigía no las pudo cambiar por
// `@nombre`. El nombre que es la mención de después (`makma`, `The Og`) necesita el padrón: eso es del ciclo
{
  const c656 = casos.find((x) => /#656/.test(x.que));
  const L656 = c656 ? LV.aLlave({ id: '1', texto: c656.texto }) : null;
  const pasan = (r) => ((L656 && L656.rondas.find((R) => R.r === r)) || { b: [] }).b.map((b) => b[1]).join(' | ');
  // 🔍 y «Rizaz» pasa a cuartos como «Rizas», por parecido, como en el ciclo (punto 32)
  ok('COMPE CHOP NUEVO CEO (CH, #656): la misma mención en cuartos pasa octavos (Gocho, NC, Makmah y astrid), y «Rizaz» es «Rizas»',
    pasan('Octavos') === '<@1> | Rizaz | <@4> |  | <@7> | <@8> |  | ', pasan('Octavos'));
  ok('… y OG pasa la semi con la misma mención en la final', pasan('Semifinales') === '<@5> | ', pasan('Semifinales'));
  ok('… y una mención cruda ya no «pasa» con cualquier otra: «The Og» contra <@14> no se la da a <@14>, que no siguió',
    pasan('Cuartos') === ' | Rizas |  | ', pasan('Cuartos'));
  ok('… ni dos menciones juntas dan «pasan 2»',
    !!L656 && L656.rondas.every((R) => R.b.every((b) => !/pasan/.test(b[2] || ''))),
    js(L656 && L656.rondas.map((R) => R.b.map((b) => b[2]))));
  // lo que NO alcanza, igual que `escuchar._check_mencion_siguiente()`
  const de = (t, r) => ((LV.aLlave({ id: '1', texto: t }) || { rondas: [] }).rondas.find((R) => R.r === r) || { b: [] })
    .b.map((b) => b[1]).join(' | ');
  ok('NO la mención que está dos veces en la ronda (el revivido): gana el otro, y la del revivido queda sin decir',
    de('# OCTAVOS\n[<@1>] vs [<@2>]\n[<@3>] vs [<@1>]\n# CUARTOS\n[<@1>] vs [<@2>]\n', 'Octavos') === '<@2> | ',
    de('# OCTAVOS\n[<@1>] vs [<@2>]\n[<@3>] vs [<@1>]\n# CUARTOS\n[<@1>] vs [<@2>]\n', 'Octavos'));
  ok('NO la mención que está en dos lados de la ronda siguiente',
    de('# CUARTOS\n[<@1>] vs [<@2>]\n[<@3>] vs [<@4>]\n# SEMIFINAL\n[<@1>] vs [<@3>]\n[<@1>] vs [<@4>]\n', 'Cuartos') === ' | ',
    de('# CUARTOS\n[<@1>] vs [<@2>]\n[<@3>] vs [<@4>]\n# SEMIFINAL\n[<@1>] vs [<@3>]\n[<@1>] vs [<@4>]\n', 'Cuartos'));
}
// 🔢 el número de cada cruce y ⚽ la fase de grupos (auditoría de los lectores, 19/11/2026, punto 33). Lo que cuenta es lo
// que ve la página: cuántos jugaron, el nombre del evento y quién pasó. Los textos de los grupos son las llaves reales
{
  const deCaso = (re) => { const c = casos.find((x) => re.test(x.que)); return c ? LV.aLlave({ id: '1', texto: c.texto }) : null; };
  const pasan = (L, r) => ((L && L.rondas.find((R) => R.r === r)) || { b: [] }).b.map((b) => b[1]).join(' | ');
  const L630 = deCaso(/#630/);
  ok('ELITE FESTIVAL VOL. 1 (ACAD, #630): «3\\. CHOP» es CHOP, así que CHOP, CARLOS y DREXX pasan octavos, y son 24 y no 28',
    pasan(L630, 'Octavos') === 'MAYEUTYK 🇺🇾 | HOTARU 🇦🇷 | CHOP 🇭🇳 | MAKMAH 🇻🇪 | CARLOS 🇪🇨 | DREXX 🇵🇪 |  | ' &&
    L630.participantes === 24, `${pasan(L630, 'Octavos')} · ${L630 && L630.participantes}`);
  const L616 = deCaso(/#616/);
  // 🔍 y «BASTY» gana el suyo con el nombre que crece, como en el ciclo (punto 32)
  ok('no se k poner style (DDS, #616): «》 A.  nc» es «nc» y gana su cuarto, como «》 C. delux»; son 17 y no 19',
    !!L616 && L616.rondas[0].b[0][0][0] === 'nc' && pasan(L616, 'Cuartos') === 'nc | crizj | delux | BASTY' &&
    L616.participantes === 17, js(L616 && [L616.rondas[0].b[0][0], pasan(L616, 'Cuartos'), L616.participantes]));
  const Lceu = deCaso(/SUPREMACIA 1/);
  ok('SUPREMACIA 1 (Fms ceuta, 16/11/2026): con «1️⃣ … 7️⃣» los cuartos no se pierden, y Geoka, Monet, Fin y Sosa pasan',
    pasan(Lceu, 'Cuartos') === 'Geoka 🇦🇷 | Monet 🇨🇳 | Fin🏳️‍⚧ | Sosa' && pasan(Lceu, 'Semifinales') === 'Geoka🇦🇷 | Fin🏳️‍⚧' &&
    Lceu.participantes === 8, `${pasan(Lceu, 'Cuartos')} · ${pasan(Lceu, 'Semifinales')} · ${Lceu && Lceu.participantes}`);
  const t482 = '### 🏆 Grupo 1\n\n* TROT 🇪🇸\n\n* PANCHOK 🇨🇱 ⚽️\n\n* DREXX 🇵🇪\n\n* ARIAXER 🇦🇷\n\n### 🏆 Grupo 2\n\n* MAKMAH 🇻🇪 \n\n' +
    '* LVEL 🇻🇪\n\n* MAJIZTRAL 🇨🇴\n\n* ERIAN 🇵🇦 ⚽️\n\n### 🏆 Grupo 3\n\n* KOURIER 🇲🇽\n\n* EMILIO ALVA 🇲🇽 ⚽️\n\n* JÚPITER 🇲🇽\n\n' +
    '* CÁLIZ 🇲🇽\n\n### 🏆 Grupo 4\n\n* JUPITER 🇲🇽 ⚽️\n\n* LVEL 🇻🇪\n\n* LEYENDA 🇦🇷\n\n* CALIZ 🇲🇽\n\n\n### SEMIS ⚔️\n\n' +
    'EMILIO ALVA 🇲🇽 vs JÚPITER 🇲🇽\n\nPANCHOK 🇨🇱 vs ERIAN 🇵🇦\n\n### FINAL 👑\n\nEMILIO ALVA 🇲🇽 vs PANCHOK 🇨🇱\n\nCAMPEÓN: PANCHOK 🇨🇱';
  const t401 = '# GRUPO A\n\n* ARDEAN 🇵🇪 ⚽️\n\n* TROT 🇪🇸\n\n* VELATZ 🇨🇱 ⚽️\n\n* MC GLOCK 🇲🇽\n\n# GRUPO B\n\n* EFÍMERO 🇨🇱 ⚽️\n\n' +
    '* CALIZ 🇲🇽\n\n* CORVO 🇧🇴\n\n* EMILIO ALVA 🇲🇽 ⚽️\n\n# GRUPO C\n\n* LORD 🇨🇴\n\n* ZETRYKO 🇨🇱 ⚽️\n\n* DREXX 🇵🇪\n\n' +
    '* FLAMA 🇦🇷 ⚽️\n\n# GRUPO D\n\n* UDDIZIM 🇧🇷\n\n* UZI 🇨🇱 ⚽️\n\n* FOL 🇦🇷 ⚽️\n\n* BLAXX 🇨🇱\n\n# GRUPO E\n\n' +
    '* REDSTONITA 🇸🇻\n\n* PANCHOK 🇨🇱 ⚽️\n\n* CARLOS 🇪🇨 ⚽️\n\n* LVEL 🇻🇪\n\n# GRUPO F\n\n* SEKKA 🇦🇷\n\n* ABYSSUS 🇨🇦 ⚽️\n\n' +
    '* MONET 🇲🇽\n\n* KUDE 🇦🇷 ⚽️\n\n\n# CUARTOS ⚔️\n\n\nARDEAN 🇵🇪 vs EFÍMERO 🇨🇱 vs ZETRYKO 🇨🇱\n\n' +
    'UZI 🇨🇱 vs PANCHOK 🇨🇱 vs ABYSSUS 🇨🇦\n\nVELATZ 🇨🇱 vs EMILIO 🇲🇽 vs FLAMA 🇦🇷\n\nFOL 🇦🇷 vs ABYSSUS 🇨🇦 vs KUDE 🇦🇷\n\n\n' +
    '# SEMIFINAL\n\nZETRYKO 🇨🇱 vs PANCHOK 🇨🇱\n\nEMILIO ALVA 🇲🇽 vs ABYSSUS 🇨🇦\n\n\n# FINAL \n\nZETRYKO 🇨🇱 vs ABYSSUS 🇨🇦';
  const L482 = LV.aLlave({ id: '1', texto: t482 }), L401 = LV.aLlave({ id: '1', texto: t401 });
  // (el ciclo: 13 y 26 —25 y ABYSSUS dos veces en cuartos—, `llaves_a_entrada.plantel()`)
  ok('MUNDIALITO (ACAD, #482): cuentan los cuatro grupos, 13 y no 4, y el evento no se llama «Grupo 1» ni como alguien de adentro',
    L482.participantes === 13 && L482.nombre === 'La llave', js([L482.participantes, L482.nombre]));
  ok('COPA DE GRUPOS (ACAD, #401): seis grupos, 26 y no 13, y el evento no se llama «GRUPO A» ni «ARDEAN»',
    L401.participantes === 26 && L401.nombre === 'La llave', js([L401.participantes, L401.nombre]));
  ok('… y el nombre que va arriba del primer grupo sí es el del evento; «FASE DE GRUPOS» suelto no',
    LV.titulo('# MUNDIALITO\n' + t482) === 'MUNDIALITO' && LV.titulo('## FASE DE GRUPOS\n' + t482) === '',
    js([LV.titulo('# MUNDIALITO\n' + t482), LV.titulo('## FASE DE GRUPOS\n' + t482)]));
  ok('… quién pasa de cada grupo es la marca (⚽), y un «Grupo 1» suelto con dos nombres no es una fase',
    js((LV.gruposDe(t482) || []).filter((x) => x[2]).map((x) => x[0] + ':' + x[1])) ===
      js(['1:PANCHOK 🇨🇱', '2:ERIAN 🇵🇦', '3:EMILIO ALVA 🇲🇽', '4:JUPITER 🇲🇽']) &&
    LV.gruposDe('### Grupo 1\n* a\n* b\n# FINAL\na vs b') === null,
    js((LV.gruposDe(t482) || []).filter((x) => x[2])));
}

console.log('\n3 · lo que guarda el vigía (bot/avisos.js)\n');
const { pareceLlave, conNombres } = await import('./avisos.js');
ok('una llave de verdad parece una llave', casos.every((c) => pareceLlave(c.texto)),
  casos.filter((c) => !pareceLlave(c.texto)).map((c) => c.que).join(', '));
ok('un anuncio no', !pareceLlave('# COPA DE PRUEBA\nMODALIDAD: 1vs1\nHORARIO: en media hora\nCUPOS: 16'));
ok('la nave de funa sí, desde la fase (sin 🆚 todavía)',
  pareceLlave('[ NAVE DE FUNA ]\n[ FASE DE ELIMINACIÓN ]\n> ⌞ Dnk🇦🇷 ⌝ ❌\n> ⌞ Heat🇵🇷 ⌝\n> ⌞ Sombra🇵🇷 ⌝\n> ⌞ Blue🇵🇦 ⌝ ❌') &&
  !pareceLlave('# NAVE DE FUNA el viernes\nInscripciones abiertas\nCUPOS: 16'));
// 🏛️ ACAD, 26/11/2026: recién publicada (los cuartos solos, sin campeón) ya es una llave; si no, el vigía la guarda al final
const acad = casos.find((c) => c.que.startsWith('ACAD: OPENING ESPECIAL PASHION'));
ok('el emoji del servidor de «vs» detrás de una viñeta: la llave de ACAD sin campeón todavía parece una llave',
  !!acad && pareceLlave(acad.texto.split('𝑺𝒆𝒎𝒊')[0]) &&
  !pareceLlave('<:copa:1> CUARTOS <:copa:1>\n<:b:2> ANA <:ARG:3> BEA\n<:copa:1> ---- <:copa:1>\nFLOR <:c:5> GIA'));
ok('el podio suelto sí, para que la página lo pegue a su llave',
  pareceLlave('│ CAMPEÓN: **FULLY🇨🇱** @FULLY\n│ SUBCAMPEÓN: SNOW🇨🇴') && pareceLlave('𝐂𝐀𝐌𝐏𝐄𝐎́𝐍: X'));
ok('las menciones pasan a nombre, con el apodo del servidor primero',
  conNombres({ content: 'CAMPEÓN: <@1>🇨🇱&<@2>🇨🇴 y <@3>', mentions: [
    { id: '1', username: 'fullylo4ded', member: { nick: 'FULLY' } },
    { id: '2', username: 'snowzzz', global_name: 'Snow' }] }) === 'CAMPEÓN: @FULLY🇨🇱&@Snow🇨🇴 y <@3>');

// 🔑 LAS INSCRIPCIONES, CADA MINUTO (Dlx, 29/09/2026: «tienes que estar
// chequeando las inscripciones constantemente»)
{
  const { svsInscribiendo, claveCiclo } = await import('./avisos.js');
  const H0 = 3600000, T = Date.UTC(2026, 8, 29, 1, 0);
  const s = svsInscribiendo([JSON.stringify({ tipo: 'evento', sv: 'FFA', ini: T + 10 * H0 }),
    JSON.stringify({ tipo: 'evento', sv: 'SR', ini: T + 14 * H0 }),
    JSON.stringify({ tipo: 'evento', sv: 'URBF', ini: T - 6 * H0 }), 'no es json'], T);
  ok('se leen las inscripciones de un evento anunciado de acá a 12 h, no de uno a 14 h ni de uno terminado',
    [...s].join(',') === 'FFA', [...s].join(','));
  const k1 = await claveCiclo('token-uno'), k2 = await claveCiclo('token-dos');
  ok('la clave del ciclo sale del token: la misma siempre, y otra con otro token',
    k1.length === 64 && k1 === await claveCiclo('token-uno') && k1 !== k2);
}

console.log('\n4 · los veredictos en vivo (5 vidas)\n');
const { svsEnVivo, veredictosALeer } = await import('./avisos.js');
const H = 3600000, T0 = Date.UTC(2026, 8, 27, 21, 30);
const vivos = svsEnVivo([JSON.stringify({ tipo: 'evento', sv: 'SR', ini: T0 }),
  JSON.stringify({ tipo: 'evento', sv: 'FFA', ini: T0 + 3 * H }),
  JSON.stringify({ tipo: 'antes', sv: 'URBF', ini: T0 }), 'no es json'], T0 + H);
ok('en vivo: el que empezó hace una hora, no el de dentro de dos ni el recordatorio',
  [...vivos].join(',') === 'SR', [...vivos].join(','));
const lista = [{ id: 'sr1', sv: 'SR' }, { id: 'u1', sv: 'URBF' }, { id: 'u2', sv: 'URBF' }, { id: 'u3', sv: 'URBF' }];
ok('se leen sólo los canales de un servidor en vivo',
  veredictosALeer(lista, new Set(['SR']), new Set(), 7).map((c) => c.id).join(',') === 'sr1');
ok('y el que tuvo mensajes hace poco, aunque su evento no figure',
  veredictosALeer(lista, new Set(), new Set(['u2']), 7).map((c) => c.id).join(',') === 'u2');
const r1 = veredictosALeer(lista, new Set(['URBF']), new Set(), 0, 2).map((c) => c.id);
const r2 = veredictosALeer(lista, new Set(['URBF']), new Set(), 1, 2).map((c) => c.id);
ok('con más canales que el tope, rotan de un minuto al otro', r1.length === 2 && r2.length === 2 &&
  r1.join() !== r2.join(), r1.join() + ' / ' + r2.join());
// la SNAKE ARENA VOL. 2 recortada, con jueces de mentira: el título de cada
// batalla, los votos (con y sin negrita, uno con `#`) y un juez que vota con
// una imagen (sin texto)
let n = 0;
const fila = (autor, texto) => ({ id: String(1553883626993881189n + BigInt(++n)), canal: 'ver', sv: 'SR', g: 'g',
  autor, pub: T0 + n * 60000, ed: T0 + n * 60000, texto });
const bat = (a, b, votos) => [fila('org', '# 🇦🇷 ' + a + ' <:VS2:1> ' + b + ' 🇦🇷')].concat(votos.map((v, i) =>
  fila('j' + i, v ? (i % 2 ? '🇦🇷 ' + v : '**' + v + ' 🇦🇷**') : '')));
const ver = [].concat(
  bat('DELUXE', 'FAZER', ['FAZER', 'DELUXE', 'FAZER']),
  bat('LHYON', 'FAZER', ['LHYON', 'LHYON', '']),
  bat('LHYON', 'DTR', ['DTR', 'DTR', 'LHYON']),
  bat('DELUXE', 'FAZER', ['DELUXE', 'DELUXE', '']),
  bat('DELUXE', 'JIMMY', ['JIMMY', 'DELUXE', '']),
  bat('DELUXE', 'LHYON', ['# ***DELUXE***', 'DELUXE', '']),
  // la bandera del otro lado del nombre: es la misma persona
  [fila('org', '# DELUXE 🇦🇷 <:VS2:1> 🇦🇷 DTR')], bat('DELUXE', 'DTR', ['DTR', 'DTR', '']).slice(1));
const Lv = LV.veredictos(ver);
const bv = Lv.length === 1 ? Lv[0].rondas[0].b : [];
ok('una tanda de veredictos con la misma pareja otra vez, no seguida, es un 5 vidas',
  Lv.length === 1 && Lv[0].rondas[0].r === '5 vidas' && Lv[0].participantes === 5, js(Lv.map((L) => L.rondas[0].r)));
// los nombres quedan como los escribió el título, con su bandera: se comparan sin ella
const gv = bv.map((b) => LV.norm(b[1]));
ok('gana la mayoría de los votos, con o sin negrita', gv.slice(0, 4).join(',') === 'fazer,lhyon,dtr,deluxe',
  gv.join(','));
ok('un empate lo desempata el que siguió peleando (el ganador se queda)', gv[4] === 'deluxe' &&
  /siguió/.test(bv[4][2]), js(bv[4]));
ok('`# ***DELUXE***` es un voto, no una batalla', bv.length === 7 && gv[5] === 'deluxe', js(bv[5]));
ok('«DELUXE 🇦🇷» y «🇦🇷 DELUXE» son la misma persona: un solo nombre en toda la tanda',
  Lv.length === 1 && Lv[0].participantes === 5 && bv[6][0][0] === bv[0][0][0], js(bv[6]));
ok('una llave no es un 5 vidas: la réplica va seguida', LV.veredictos([].concat(
  bat('A', 'B', ['A', 'B', '']), bat('A', 'B', ['A', 'A', '']), bat('A', 'C', ['C', 'C', '']))).length === 0);
// 🔴 la MAÑANA DE LLUVIA VOL 1 de FFA (07/10/2026): una llave votada ronda por ronda, con un título mal escrito
// («JUPITER vs RAYO» en cuartos) que repite la pareja de la semi. El que gana no se queda: no es un 5 vidas
ok('una llave votada con un título mal escrito no es un 5 vidas', LV.veredictos([].concat(
  bat('JUPITER', 'RAYO', ['JUPITER']), bat('SCOT', 'ZA', ['ZA']), bat('TROT', 'ALDRE', ['ALDRE']),
  bat('PROMETHEUS', 'RAYO', ['RAYO']), bat('JUPITER', 'RAYO', ['JUPITER']), bat('ZA', 'ALDRE', ['ZA']),
  bat('RAYO', 'ALDRE', ['RAYO']), bat('ZA', 'JUPITER', ['ZA']))).length === 0);

// 🔑 EL CONTRATO CON PYTHON: `escuchar.veredictos()` carga los 5 vidas en el
// ciclo (Dlx, 28/09/2026: «A y b»), así que la página tiene que armar LAS
// MISMAS batallas con los mismos ganadores. Los casos son reales, con los
// autores tapados: ver `python bot/llaves_casos.py --veredictos`.
console.log('\n5 · los veredictos, contra Python (bot/llaves_casos.json)\n');
for (const c of JSON.parse(readFileSync(join(aqui, 'llaves_casos.json'), 'utf8')).veredictos || []) {
  const r = LV.veredictos(c.filas).map((L) => ({ n: L.participantes, ronda: L.rondas[0].r, terminada: L.terminada,
    batallas: L.rondas[0].b.map((x) => [x[0], x[1], x[2]]) }));
  ok(c.que, js(r) === js(c.eventos), `JS:     ${js(r).slice(0, 400)}\n      Python: ${js(c.eventos).slice(0, 400)}`);
}

// 🔑 LA NAVE DE FUNA (Dlx, 29/09/2026): la fase de eliminación y el podio con
// medallas, igual que `escuchar.funa_de()` y `escuchar.medallas_de()`.
console.log('\n6 · la nave de funa, contra Python (bot/llaves_casos.json)\n');
for (const c of JSON.parse(readFileSync(join(aqui, 'llaves_casos.json'), 'utf8')).funa || []) {
  // y en qué ronda cayó cada uno («ELIMINADO #3»), igual que `escuchar.funa_rondas()`
  const r = { fase: LV.funaDe(c.texto), medallas: LV.medallasDe(c.texto), rondas: LV.funaRondas(c.texto) };
  const e = { fase: c.fase, medallas: c.medallas, rondas: c.rondas === undefined ? null : c.rondas };
  ok(c.que, js(r) === js(e), `JS:     ${js(r).slice(0, 400)}\n      Python: ${js(e).slice(0, 400)}`);
  const L = LV.aLlave({ id: '1', texto: c.texto });
  ok('  y la llave la trae: la fase entera y el plantel de todos',
    L && L.funa && L.funa.length === c.fase.length && L.participantes >= c.fase.length,
    js(L && [L.funa && L.funa.length, L.participantes]));
}
const soloFase = LV.aLlave({ id: '1', texto: '[ FASE DE ELIMINACIÓN ]\n⌞A⌝ ❌\n⌞B⌝\n⌞C⌝ ❌\n⌞D⌝\n' });
ok('una nave de funa se ve desde la fase, antes de la final',
  soloFase && soloFase.funa.length === 4 && soloFase.enJuego === 'Fase de eliminación', js(soloFase && soloFase.enJuego));
const conMedalla = LV.aLlave({ id: '1', texto: 'nave de funa:\n1 - [A] ❌\n2 - [B]\n3 - [C] ❌\n4 - [D]\nFinal\n[B] 🆚 [D]\n🥇 D\n🥈 B' });
ok('y la final sin «CAMPEÓN» toma el 🥇 del podio', conMedalla && conMedalla.terminada &&
  conMedalla.rondas[conMedalla.rondas.length - 1].b[0][1] === 'D', js(conMedalla && conMedalla.rondas));

// 🔑 LA LLAVE COMO SE JUGÓ, DE #VEREDICTOS (Dlx, 02/10/2026: «el orden verdadero de las llaves… estaba en el canal
// de veredictos»): la página arma LA MISMA llave que `escuchar.llaves_de_veredictos()`. Ver `python bot/llaves_casos.py
// --llaves-v`.
console.log('\n7 · la llave de #veredictos, contra Python (bot/llaves_casos.json)\n');
for (const c of JSON.parse(readFileSync(join(aqui, 'llaves_casos.json'), 'utf8')).llaves_v || []) {
  const r = LV.llavesDeVeredictos(c.filas).map((L) => L.batallas);
  ok(c.que, js(r) === js(c.llaves), `JS:     ${js(r).slice(0, 600)}\n      Python: ${js(c.llaves).slice(0, 600)}`);
}

// 🔁 «REPLICA : X» NO ES UNA PERSONA (RANKED 2, #632, FDS, 13/11/2026): el contrato de arriba trae la llave entera; esto
// mira lo que el contrato no ve, igual que `escuchar._check_replica()`
console.log('\n7b · la réplica no es una persona: «# REPLICA : RAIZER VS DIOS» (RANKED 2, #632)\n');
{
  const T1 = 1794616086002;
  const fv = (seg, texto, autor = 'j8') => ({ id: String((BigInt(T1 + seg * 1000) - 1420070400000n) << 22n), canal: 'v',
    sv: 'FDS', g: '77', autor, pub: T1 + seg * 1000, ed: T1 + seg * 1000, texto });
  const lados = (rows) => LV.llavesDeVeredictos(rows).map((L) => L.batallas.map((b) => [b[0], b[1]]));
  const gana = (rows, lado) => {
    const b = [].concat(...LV.llavesDeVeredictos(rows).map((L) => L.batallas)).find((x) => x[1][0] === lado);
    return b ? [b[2], b[3]] : null;
  };
  const g1 = gana([fv(395, '#  CUARTOS'), fv(427, '## RAIZER VS DIOS VS 4´C'), fv(435, '# REPLICA : RAIZER VS DIOS'),
    fv(500, '### 4´C'), fv(610, '### DIOS')], 'RAIZER');
  ok('la réplica se funde con «RAIZER VS DIOS VS 4´C» y los votos que siguen son sólo entre los de la réplica',
    js(g1) === js(['DIOS', 'veredicto']), js(g1));
  const g2 = gana([fv(0, '# CUARTOS'), fv(10, '## ANA VS BEA'), fv(20, 'ANA'), fv(21, 'ANA'), fv(22, 'BEA'),
    fv(30, '# REPLICA: ANA VS BEA'), fv(40, 'BEA')], 'ANA');
  ok('… y los votos de antes se borran: hubo réplica porque no decidieron', js(g2) === js(['BEA', 'veredicto']), js(g2));
  const l3 = lados([fv(0, '# CUARTOS'), fv(10, '## ANA VS BEA VS CAMI'), fv(20, 'ANA'), fv(30, '# SEMIFINALES'),
    fv(40, 'REPLICA: ANA VS BEA'), fv(50, 'ANA'), fv(60, '## Mcnadie vs Pichu (réplica)'), fv(70, 'Pichu'),
    fv(80, '## REPLICAS VS BEA')]);
  ok('NO se funde si sus lados no están en la anterior de ESA ronda: queda suya, sin la marca; «REPLICAS» es un nombre',
    js(l3) === js([[['CUARTOS', ['ANA', 'BEA', 'CAMI']], ['SEMIFINALES', ['ANA', 'BEA']],
      ['SEMIFINALES', ['Mcnadie', 'Pichu']], ['SEMIFINALES', ['REPLICAS', 'BEA']]]]), js(l3));
  // en un 5 vidas sigue siendo su propia batalla, como la réplica que no se marca: «réplica» en la de antes
  for (const tit of ['# REPLICA: ANA 🆚 BEA', '# ANA 🆚 BEA (réplica)']) {
    const v5 = LV.veredictos([fv(0, '# ANA 🆚 BEA', 'org'), fv(10, 'ANA', 'a'), fv(11, 'BEA', 'b'), fv(20, tit, 'org'),
      fv(30, 'ANA', 'a'), fv(31, 'ANA', 'b'), fv(40, '# ANA 🆚 CAMI', 'org'), fv(50, 'ANA', 'a'),
      fv(60, '# CAMI 🆚 BEA', 'org'), fv(70, 'CAMI', 'a'), fv(80, '# BEA 🆚 ANA', 'org'), fv(90, 'BEA', 'a')]);
    const b5 = v5.length ? v5[0].rondas[0].b.slice(0, 2).map((x) => [x[0], x[1], x[2]]) : [];
    ok(`5 vidas con «${tit.slice(2)}»: la pareja, sin la marca, y la de antes con «réplica»`,
      js(b5) === js([[['ANA', 'BEA'], '', 'votos 1–1 · réplica'], [['ANA', 'BEA'], 'ANA', 'votos 2–0']]), js(b5));
  }
}

// 🔑 ¿DE QUÉ ANUNCIO ES ESTA LLAVE? (`LlaveVivo.deEvento()`, 05/10/2026). FFA anunció «DESGRACIAS EN TOKYO VOL 23 1v1»
// y su llave dice «VOL 22 1v1»: por nombre no se juntan —a propósito— y la HUÉRFANA sí, con las reglas de
// `_huerfanas()` de sheet/llaves_web.py. El texto y los anuncios son los de esa tarde.
console.log('\n8 · la llave huérfana: el título copiado de la edición anterior\n');
{
  const ms = (iso) => Date.parse(iso + 'Z');
  const llave = LV.aLlave(LV.unirPartidas([{ id: '1556736745129639998', canal: '9', sv: 'FFA', g: '1', autor: 'x',
    pub: ms('2026-10-05T18:36:00'), ed: ms('2026-10-05T18:57:00'),
    texto: '**__ ↱🉐 | DESGRACIAS EN TOKYO VOL 22 1v1|  🉐 ↲__**\n\n**[•OCTAVOS DE FINAL•]**\n\n' +
      '▪️   [NC 🇦🇷] 🆚 [1200 🇰🇷] 🆚 [MAJIZTRAL 🇨🇴]\n▪️   [KEIDER 🇧🇷] 🆚 [BENJIXO 🇱🇸] 🆚 [OG 🇻🇪]\n' +
      '▪️   [] 🆚 [] 🆚 []\n\n▪️ **[•CUARTOS DE FINAL•]**\n\n▪️   [] 🆚 []\n\n▪️**[• FINAL•]**\n\n▪️ [] 🆚 []\n' }])[0]);
  const link = (id) => 'https://discord.com/channels/1/2/' + id;
  const v23 = { nombre: 'DESGRACIAS EN TOKYO VOL 23 1v1', sv: 'FFA', cuando: '2026-10-05T18:29:40',
    link: link('1556727593766617089'), mod: '1v1' };
  const anuncios = [v23,
    { nombre: 'DESGRACIAS EN TOKYO VOL 22', sv: 'FFA', cuando: '2026-10-05T02:57:00', link: link('1556492935757828148'), mod: 'pandilla' },
    { nombre: 'lapalera del edi', sv: 'FFA', cuando: '2026-10-05T06:58:00', link: link('1556557525598470155'), mod: '1v1' }];
  const ctx = { anuncios, todas: [llave] };
  ok('la llave se lee: dos batallas de a tres', llave && llave.rondas[0].b.length === 2 && llave.rondas[0].b[0][0].length === 3,
    js(llave && llave.rondas));
  ok('por nombre no: «VOL 22» contra «VOL 23» son dos ediciones', !LV.porNombre(v23, [llave]));
  ok('con la huérfana sí: es la única de esa serie, publicada después del anuncio', LV.deEvento(v23, [llave], ctx) === llave);
  ok('y ningún otro anuncio se la lleva', anuncios.slice(1).every((a) => !LV.deEvento(a, [llave], ctx)));
  const v22hoy = { nombre: 'DESGRACIAS EN TOKYO VOL 22 1v1', sv: 'FFA', cuando: '2026-10-05T18:20:00', link: '', mod: '1v1' };
  const ctx2 = { anuncios: anuncios.concat([v22hoy]), todas: [llave] };
  ok('si el «VOL 22» también se anunció a horario, la llave es de ése',
    LV.deEvento(v22hoy, [llave], ctx2) === llave && !LV.deEvento(v23, [llave], ctx2));
  const otra = Object.assign({}, llave, { id: '2', pub: llave.pub + 60000 });
  ok('con dos candidatas no elige', !LV.deEvento(v23, [llave], { anuncios, todas: [llave, otra] }));
  const equipos = Object.assign({}, llave, { rondas: [{ r: 'Octavos', b: [[['A, B', 'C, D'], '', '', []], [['E, F', 'G, H'], '', '', []]] }] });
  ok('un 1v1 no se lleva una llave de equipos', !LV.deEvento(v23, [equipos], { anuncios, todas: [equipos] }));
  const v24 = { nombre: 'DESGRACIAS EN TOKYO VOL 24 1v1', sv: 'FFA', cuando: '2026-10-05T18:31:00', link: '', mod: '1v1' };
  ok('publicada después del SIGUIENTE anuncio de la serie, no', !LV.deEvento(v23, [llave], { anuncios: anuncios.concat([v24]), todas: [llave] }));
  ok('sin contexto, sólo por nombre (como antes)', !LV.deEvento(v23, [llave]));
  ok('el parecido de la serie es el de difflib', Math.abs(LV.parecido('desgraciasentokyovol', 'desgraciasentokiovol') - 0.95) < 1e-9);
  // 🔴 LA ASIGNACIÓN ENTERA (revisión del 05/10/2026): la VOL 22 a la 1 PM con su llave, y la VOL 23 a las 5 PM con una
  // llave que COPIÓ el título «VOL 22». Preguntando de a uno, la 22 podía llevarse la de la 23 y la 23 quedaba sin nada
  {
    const texto22 = '**DESGRACIAS EN TOKYO VOL 22 1v1**\n[OCTAVOS]\n[A] 🆚 [B]\n[C] 🆚 [D]\n[FINAL]\n[A] 🆚 [C]\n';
    const mk = (id, pub) => LV.aLlave(LV.unirPartidas([{ id, canal: '9', sv: 'FFA', g: '1', autor: 'x' + id, pub, ed: pub, texto: texto22 }])[0]);
    const real22 = mk('5001', ms('2026-10-05T17:05:00'));
    const copia = mk('5002', ms('2026-10-05T21:05:00'));
    const a22 = { nombre: 'DESGRACIAS EN TOKYO VOL 22 1v1', sv: 'FFA', cuando: '2026-10-05T17:00:00', link: link('1556711315865600000'), mod: '1v1' };
    const a23 = { nombre: 'DESGRACIAS EN TOKYO VOL 23 1v1', sv: 'FFA', cuando: '2026-10-05T21:00:00', link: link('1556771713843200000'), mod: '1v1' };
    const todasL = [real22, copia];
    const c3 = { anuncios: [a22, a23], todas: todasL };
    const r = LV.asignar([a22, a23], todasL);
    ok('el mismo día: la 22 se lleva la suya (la más cerca en el tiempo) y la 23 la que copió el título',
      r.deLlave['5001'] === a22 && r.deLlave['5002'] === a23, js(Object.keys(r.deLlave)));
    ok('y la página pregunta lo mismo de a una llave', LV.deEvento(a23, [copia], c3) === copia
      && LV.deEvento(a22, [real22], c3) === real22 && LV.deEvento(a22, [copia], c3) === null);
    ok('un anuncio sin hora se mide desde que se publicó', LV.porNombre(Object.assign({}, a22, { cuando: null }), [real22]) === real22);
  }
  // 🔴 EL ANUNCIO QUE SE CONTRADICE (FFA, 05/10/2026, en vivo): «DESGRACIAS EN TOKYO VOL 24 2v2» con la modalidad «1v1»
  // —copiada de la VOL 23— y una llave de equipos titulada «VOL 24». Por la modalidad sola, el «1v1» no se la llevaba
  {
    const t24 = '# __ ↱🉐 | DESGRACIAS EN TOKYO VOL 24 |  🉐️ ↲__\n[OCTAVOS]\n[A, B] 🆚 [C, D]\n[E, F] 🆚 [G, H]\n';
    const L24 = LV.aLlave(LV.unirPartidas([{ id: '1556774086049533993', canal: '9', sv: 'FFA', g: '1', autor: 'x',
      pub: 1791234265000, ed: 1791235707000, texto: t24 }])[0]);
    const a24 = { nombre: 'DESGRACIAS EN TOKYO VOL 24 2v2', sv: 'FFA', cuando: '2026-10-05T20:46:17',
      link: link('1556761970554708040'), mod: '1v1' };
    ok('la llave de equipos es de equipos', LV.formaLlave(L24) === 'equipos', LV.formaLlave(L24));
    ok('el anuncio que se contradice no tiene forma, y se lleva su llave',
      LV.formaDelAnuncio(a24) === '' && LV.deEvento(a24, [L24], { anuncios: [a24], todas: [L24] }) === L24);
    ok('el nombre sólo anula: sin modalidad, sin forma; y si coinciden, descarta como antes',
      LV.formaDelAnuncio({ nombre: 'COPA 2v2', mod: '' }) === '' &&
      !LV.deEvento(Object.assign({}, a24, { nombre: 'DESGRACIAS EN TOKYO VOL 24 1v1' }), [L24], { anuncios: [], todas: [L24] }));
  }
  // 🔴 UNA LLAVE ES DE UN SOLO EVENTO (05/10/2026): «COPA SOOLAR» a las 3:39 PM y «COPA SOOLAR 2» a las 7:41 PM, las
  // dos de FFA; la llave en vivo de la 2 no puede ser también de la 1 (un número contra ninguno no choca)
  {
    const cs1 = { nombre: 'COPA SOOLAR', sv: 'FFA', cuando: '2026-10-04T19:39:40', link: link('1556386595580682261'), mod: '1v1' };
    const cs2 = { nombre: 'COPA SOOLAR 2', sv: 'FFA', cuando: '2026-10-04T23:41:34', link: link('1556447470379208749'), mod: '1v1' };
    const L2 = { id: '7002', sv: 'FFA', nombre: 'COPA SOOLAR 2', pub: ms('2026-10-04T23:50:00'), ed: ms('2026-10-05T00:30:00'),
      rondas: [{ r: 'Octavos', b: [[['A', 'B'], '', '', []], [['C', 'D'], '', '', []]] }] };
    const r = LV.asignar([cs1, cs2], [L2]);
    ok('la llave en vivo de la 2 es sólo de la 2', r.porAnuncio.length === 1 && r.porAnuncio[0][0] === cs2,
      js(r.porAnuncio.map((x) => x[0].nombre)));
    ok('y la página no se la da a la 1', !LV.deEvento(cs1, [L2], { anuncios: [cs1, cs2], todas: [L2] })
      && LV.deEvento(cs2, [L2], { anuncios: [cs1, cs2], todas: [L2] }) === L2);
    const rep2 = Object.assign({}, cs2, { nombre: 'COPA SOOLAR 2 (HOY)', link: link('1556447470379208800') });
    const r2 = LV.asignar([cs2, rep2], [L2]);
    ok('el mismo evento anunciado dos veces: los dos anuncios la llevan', r2.porAnuncio.length === 2, js(r2.porAnuncio.length));
  }
  // 🔴 UN `⌞` SIN CERRAR EN UN CRUCE ENTERO (WETTSIDDEE #2, 07/10/2026): `⌞tuca  vs.   ⌞malasia⌝` se comía los dos
  // cuartos de abajo y salía UN cruce de cuatro
  {
    const rs = LV.rondasDe('`[ Cuartos ]`\n⌞mati cerna⌝   vs.   ⌞vandu ⌝\n⌞tuca  vs.   ⌞malasia⌝\n⌞soneto⌝   vs.   ⌞makma⌝\n⌞agus⌝   vs.   ⌞ nc⌝ **X1**');
    const lados = rs.length ? rs[0][1].map((b) => (b[0] || b).join ? (b[0] || b).join(' | ') : String(b)) : [];
    ok('un `⌞` sin cerrar en un cruce entero no se come los de abajo: cuatro cruces de dos', rs.length === 1 &&
      rs[0][1].length === 4, js(rs));
    ok('y un equipo partido en dos renglones se sigue juntando',
      LV.unirContinuadas('⌞Hassan 🇪🇬 +\nAna + Bea⌝ vs ⌞C + D + E⌝') === '⌞Hassan 🇪🇬 + Ana + Bea⌝ vs ⌞C + D + E⌝',
      LV.unirContinuadas('⌞Hassan 🇪🇬 +\nAna + Bea⌝ vs ⌞C + D + E⌝'));
    void lados;
  }
  // 🔴 EL MISMO NOMBRE ESCRITO DISTINTO (07/10/2026): FFA anunció «WETTTSIIIDEE #2» (2:13 PM) y su llave dice
  // «[ WETTSIDDEE #2 ]» (2:23 PM). Ni una palabra igual: en vivo no aparecía, y el ciclo (nombre entero, 0,83) sí la juntaba
  {
    const w1 = { nombre: 'WETTTSIIIDEE', sv: 'FFA', cuando: '2026-10-07T03:57:44', link: link('1557240488736718869'), mod: '1V1' };
    const w2 = { nombre: 'WETTTSIIIDEE #2', sv: 'FFA', cuando: '2026-10-07T18:13:08', link: link('1557455756029206689'), mod: '1V1' };
    const Lw = { id: '7003', sv: 'FFA', nombre: 'WETTSIDDEE 2', pub: ms('2026-10-07T18:23:07'), ed: ms('2026-10-07T19:20:00'),
      rondas: [{ r: 'Octavos', b: [[['A', 'B'], '', '', []], [['C', 'D'], '', '', []]] }] };
    const r = LV.asignar([w1, w2], [Lw]);
    ok('«WETTTSIIIDEE #2» se lleva «WETTSIDDEE #2»: el nombre entero se parece como en el ciclo (0,8)',
      r.porAnuncio.length === 1 && r.porAnuncio[0][0] === w2, js(r.porAnuncio.map((x) => x[0].nombre)));
    const Lotro = Object.assign({}, Lw, { id: '7004', nombre: 'NOCHE DE BOOMBAP' });
    ok('y un nombre que no se parece sigue sin llevársela', !LV.asignar([w2], [Lotro]).porAnuncio.length);
    const L3 = Object.assign({}, Lw, { id: '7005', nombre: 'WETTSIDDEE 3' });
    ok('ni con otro número (#2 contra #3)', !LV.asignar([w2], [L3]).porAnuncio.length);
  }
  ok('la serie: sin números, sin modalidad y sin la temporada del organizador',
    LV.serie('DESGRACIAS EN TOKYO VOL 23 1v1') === 'desgraciasentokyovol' && LV.serie('COMPE DEL VACILE T2 #1') === 'compedelvacile',
    js([LV.serie('DESGRACIAS EN TOKYO VOL 23 1v1'), LV.serie('COMPE DEL VACILE T2 #1')]));
}

// 🧷 LO QUE ARREGLÓ LA PASADA DEL 18/11/2026, para que no vuelva: los participantes y el tercer puesto como en Python,
// y nada que tumbe el archivo entero en un navegador viejo (un lookbehind en Safari < 16.4, un `var` repetido)
console.log('\n9 · lo de la pasada del 18/11: participantes, el tercero y el archivo entero\n');
{
  for (const [re, n] of [[/^FFA · 1552159144008613962/, 15], [/^19 CUP HALLOWEEN/, 11]]) {
    const c = casos.find((x) => re.test(x.que));
    const L = c ? LV.aLlave({ id: '1', texto: c.texto }) : null;
    ok('participantes como llaves_a_entrada.plantel(): ' + (c ? c.que.slice(0, 40) : String(re)), !!L && L.participantes === n,
      String(L && L.participantes));
  }
  const c = casos.find((x) => /19 CUP VOL\. 2/.test(x.que));
  const T = c ? LV.aLlave({ id: '1', texto: c.texto }).rondas.find((R) => R.r === 'Tercer puesto') : null;
  ok('el tercero lo dice el podio (DDF 19 CUP VOL. 2: CRISZJ, como escuchar._tercero_del_podio)', !!T && T.b[0][1] === 'CRISZJ',
    js(T && T.b[0]));
  const c2 = casos.find((x) => /la 🥉 sola/.test(x.que));
  const T2 = c2 ? LV.aLlave({ id: '1', texto: c2.texto }).rondas.find((R) => R.r === 'Tercer puesto') : null;
  ok('un tercero compartido («Bea + Dora») sigue sin ganador', !!T2 && T2.b[0][1] === '', js(T2 && T2.b[0]));
  // 🥉 el 3.º que la llave escribe (auditoría de los lectores, 19/11/2026, punto 6): la página lo muestra como Python
  const ter3 = (re) => {
    const c3 = casos.find((x) => re.test(x.que));
    const L3 = c3 ? LV.aLlave({ id: '1', texto: c3.texto }) : null;
    const R3 = L3 && L3.rondas.find((R) => R.r === 'Tercer puesto');
    return R3 ? R3.b.map((b) => b[1]) : null;
  };
  ok('MF DOOM (DDS, #604): «T E R C E R   P U E S T O» es el tercer puesto y el podio dice MONET', js(ter3(/#604/)) === js(['MONET']),
    js(ter3(/#604/)));
  ok('GG SANGRERAP #6 (FDS, #529): con «TERCER LUGAR |» arriba, el «🥉 [ sosa ]» del pie es el 3.º',
    js(ter3(/#529.*TERCER LUGAR/)) === js(['sosa 🇺🇾']), js(ter3(/#529.*TERCER LUGAR/)));
  ok('RAP SIN GROSERIAS #6 (FDS, #653): «4x4» no es el nombre del 3.º', js(ter3(/#653/)) === js(['MCAREPA']), js(ter3(/#653/)));
  ok('ALL VALLEY (LKR, #650): `**__3ER PUESTO:__** Soul B`, sin borde de palabra adelante del 3',
    js(ter3(/#650/)) === js(['Soul B 🇨🇱']), js(ter3(/#650/)));
  ok('no se k poner style (DDS, #616): sin podio, la batalla sin «vs» de abajo no es el 3.º', js(ter3(/#616/)) === js(['']),
    js(ter3(/#616/)));
  const trad = (re) => { const c3 = casos.find((x) => re.test(x.que)); return c3 ? LV.traducir(LV.plano(c3.texto)) : ''; };
  ok('DISCORD STYLE ED. 15 (DDS, #578): «SUBCAMPEÓN: ABRAHAM 🥉 | VILCA» son dos renglones, y el segundo es el 3.º',
    trad(/#578/).indexOf('SUBCAMPEÓN: ABRAHAM\n3ER PUESTO: VILCA') >= 0, trad(/#578/).slice(-80));
  ok('Shaoling Battles #2 (FDS, #519): «3ER PUESTO | 4x4» es el formato, así que el «🥉 [ Habraham ]» del pie es el 3.º',
    trad(/#519/).indexOf('3ER PUESTO: [ Habraham') >= 0, trad(/#519/).slice(-80));
  // RAP SIN GROSERIAS #4 (FDS, #591, 08/11/2026) escribe las etiquetas del podio abajo del 3.º; acá, con su batalla
  const t591 = 'SEMIFINALES\n[Scot] vs [dios]\n[Mcarepa] vs [sin limites]\nTERCER LUGAR |\n① [ Scot ] vs [ Mcarepa ]\n' +
    'FINAL\n[sin limites] vs [dios]\nCAMPEÓN: [ DIOS ]\nSUBCAMPEÓN: [SIN LIMITES]\n3ER PUESTO: [  MCAREPA]\n<@1> \n<@2>\n@dan666._ \n';
  const T591 = LV.aLlave({ id: '1', texto: t591 }).rondas.find((R) => R.r === 'Tercer puesto');
  ok('las menciones de abajo de «3ER PUESTO: [ MCAREPA]» son sus etiquetas, no otro 3.º (FDS, #591)',
    !!T591 && T591.b[0][1] === 'Mcarepa', js(T591 && T591.b[0]));
  // 👑 la corona al pie es el campeón, como `escuchar.CORONA` (auditoría de los lectores del 19/11/2026, punto 24)
  const campeonDe = (re) => {
    const c4 = casos.find((x) => re.test(x.que));
    const L4 = c4 ? LV.aLlave({ id: '1', texto: c4.texto }) : null;
    const F4 = L4 && L4.rondas.find((R) => R.r === 'Final');
    return F4 ? [F4.b[0][1], L4.terminada] : null;
  };
  ok('FAT BATTLES HALOWEEN (ACAD, #617): «# 👑 MILO 🇲🇽» al pie es el campeón y la llave terminó',
    js(campeonDe(/#617/)) === js(['MILO 🇲🇽', true]), js(campeonDe(/#617/)));
  ok('ELITE FESTIVAL VOL. 1 (ACAD, #630): «# 👑CARLOS👑», con la corona a los dos lados: CARLOS, sin la de atrás',
    js(campeonDe(/#630/)) === js(['CARLOS 🇪🇨', true]) && /CAMPEÓN: CARLOS$/.test(trad(/#630/)),
    js(campeonDe(/#630/)) + ' · ' + trad(/#630/).slice(-30));
  ok('GG SANGRERAP 4 (FDS, #525): «Vilca🇵🇪👑» lleva la corona y perdió: el campeón es Last',
    (campeonDe(/#525/) || [])[0] === 'Last 🇺🇾', js(campeonDe(/#525/)));
  const fin4 = '# SEMIS\n[Ana 🇦🇷] vs [Bea]\n[Cami 🇻🇪] vs [Dora]\n# FINAL\n[Ana 🇦🇷] vs [Cami 🇻🇪]\n';
  ok('la corona que no nombra a un finalista no es el campeón: una frase de DDF, un alias, el MVP',
    fin(fin4 + '\n👑 **¡QUE COMIENCE LA BATALLA!** 👑\n\n@everyone') === '' &&
    fin('# FINAL\nPANCHOK 🇨🇱 vs MILO 🇲🇽\n\n# 👑 MILO MALAVIBRA') === '' && fin(fin4 + '👑 MVP | **Ana 🇦🇷**') === '',
    js([fin(fin4 + '\n👑 **¡QUE COMIENCE LA BATALLA!** 👑'), fin('# FINAL\nPANCHOK 🇨🇱 vs MILO 🇲🇽\n\n# 👑 MILO MALAVIBRA')]));
  // (la mención cruda se traduce igual que en Python; quién es lo dice el ciclo. En vivo llega como `@nombre`)
  ok('… y la misma mención sí: «👑 <@2>» es «CAMPEÓN: <@2>», y «👑 @Cami» con la final del vigía es Cami',
    LV.traducir('# FINAL\n[<@1>] 🆚 [<@2>]\n👑 <@2>').endsWith('CAMPEÓN: <@2>') &&
    fin('# FINAL\n[@Ana] 🆚 [@Cami]\n👑 @Cami') === '@Cami',
    js([LV.traducir('# FINAL\n[<@1>] 🆚 [<@2>]\n👑 <@2>').slice(-20), fin('# FINAL\n[@Ana] 🆚 [@Cami]\n👑 @Cami')]));
  // 👥 la « y » de una llave que escribe así sus equipos, como `escuchar._con_su_y()` (auditoría de los lectores del
  // 19/11/2026, punto 24)
  const ganDe = (t, r, lado) => {
    const Ly = LV.aLlave({ id: '1', texto: t });
    const Ry = Ly && Ly.rondas.find((R) => R.r === r);
    const by = Ry && Ry.b.find((x) => x[0].indexOf(lado) >= 0);
    return by ? by[1] : null;
  };
  const c602 = casos.find((x) => /#602/.test(x.que));
  const t602 = c602 ? c602.texto : '';
  const mas602 = t602.replace(/ Y (?!4RTO)/g, ' + ');
  ok('DUO STYLE 2 VS 2 EDICION 4 (DDS, #602): el octavo de «TOBALSILLO Y MARK» lo ganó el equipo, que en cuartos es «MARK Y TOBALSILLO»',
    ganDe(t602, 'Octavos', 'TOBALSILLO Y MARK') === 'TOBALSILLO Y MARK', js(ganDe(t602, 'Octavos', 'TOBALSILLO Y MARK')));
  // (con « + » la página muestra el equipo con comas: «TOBALSILLO, MARK»)
  ok('… igual que escrita con « + », y el 3.º del podio («VILCA Y DANU», «VILCA + DANU») sigue siendo del equipo',
    ganDe(mas602, 'Octavos', 'TOBALSILLO, MARK') === 'TOBALSILLO, MARK' &&
    ganDe(t602, 'Tercer puesto', 'VILCA Y DANU') === 'VILCA Y DANU' && ganDe(mas602, 'Tercer puesto', 'VILCA, DANU') === 'VILCA, DANU',
    js([ganDe(mas602, 'Octavos', 'TOBALSILLO, MARK'), ganDe(t602, 'Tercer puesto', 'VILCA Y DANU'), ganDe(mas602, 'Tercer puesto', 'VILCA, DANU')]));
  ok('NO un equipo del podio que no es ninguno de los dos, ni uno a medias, ni dos personas juntas en 🥉 de un uno contra uno',
    ganDe(t602.replace('3ER PUESTO: VILCA Y DANU', '3ER PUESTO: VILCA Y NOBU'), 'Tercer puesto', 'VILCA Y DANU') === '' &&
    ganDe(t602.replace('3ER PUESTO: VILCA Y DANU', '3ER PUESTO: VILCA'), 'Tercer puesto', 'VILCA Y DANU') === '' &&
    ganDe(mas602.replace('3ER PUESTO: VILCA + DANU', '3ER PUESTO: VILCA + NOBU'), 'Tercer puesto', 'VILCA, DANU') === '' &&
    ganDe('# SEMIS\n[Ana] vs [Bea]\n[Cami] vs [Dora]\n# TERCER LUGAR\n[Bea] vs [Dora]\n# FINAL\n[Ana] vs [Cami]\n3ER PUESTO: Bea + Dora',
      'Tercer puesto', 'Bea') === '');
  // (la segunda, justo después de la #602: si la « y » se quedara puesta, «TOBALSILLO Y MARK» sería un equipo acá también)
  ok('NO el nombre suelto con « y » de una llave de uno contra uno, y la « y » de la #602 no se queda puesta para la siguiente',
    ganDe('# CUARTOS\n[Ana] vs [Bea]\n[Cami] vs [Juan y Pedro]\n# FINAL\n[Ana] vs [Pedro y Juan]\n', 'Cuartos', 'Cami') === '' &&
    ganDe(t602, 'Octavos', 'TOBALSILLO Y MARK') === 'TOBALSILLO Y MARK' &&
    ganDe('# CUARTOS\n[Ana] vs [Bea]\n[Cami] vs [TOBALSILLO Y MARK]\n# FINAL\n[Ana] vs [MARK Y TOBALSILLO]\n', 'Cuartos', 'Cami') === '');
  // 🔢 las rondas escritas con número no son la final (auditoría de los lectores del 19/11/2026, punto 7): lo que muestra
  // la página. Ver `escuchar.RONDA_NUMERO` y `nombreDeRonda()`
  const llaveDe = (re) => { const c = casos.find((x) => re.test(x.que)); return c ? LV.aLlave({ id: '1', texto: c.texto }) : null; };
  const formaDe = (Ln) => (Ln ? Ln.rondas.map((R) => R.r + ' ' + R.b.length) : null);
  const fms = llaveDe(/^FDS · FMS DAY, Clasificatorio/), l562 = llaveDe(/^#562 FMS ZZZ/), otrasN = llaveDe(/^… las otras formas: «16avos/);
  ok('FMS DAY (FDS, 26/04/2026): la página muestra octavos, cuartos y semis, no dos finales',
    js(formaDe(fms)) === js(['Octavos 8', 'Cuartos 2', 'Semifinales 1']), js(formaDe(fms)));
  const pasa562 = l562 ? l562.rondas[0].b.filter((b) => b[1]).map((b) => b[1]) : null;
  ok('#562 (LKR, 02/11/2026): con «8VOS DE FINAL», 8 octavos y Calíz pasa a cuartos; sin final, la llave no terminó',
    js(formaDe(l562)) === js(['Octavos 8', 'Cuartos 1']) && js(pasa562) === js(['Calíz']) && l562.terminada === false,
    js([formaDe(l562), pasa562, l562 && l562.terminada]));
  ok('«16avos de final», «1/8 DE FINAL», «CUARTO DE FINAL» y «1 / 2 FINAL», cada una su ronda; «🏅 4to lugar» no es una batalla',
    js(formaDe(otrasN)) === js(['Dieciseisavos 2', 'Octavos 4', 'Cuartos 2', 'Semifinales 1', 'Final 1']), js(formaDe(otrasN)));
  // (en #veredictos, como `escuchar.llaves_de_veredictos()`: «# 8VOS DE FINAL» abre los octavos)
  const t0v = 1793656800000, idv = (s) => String((BigInt(t0v + s * 1000) - 1420070400000n) << 22n);
  const filaV = (s, texto) => ({ id: idv(s), canal: 'v', sv: 'LKR', g: '77', autor: 'org', pub: t0v + s * 1000, ed: t0v + s * 1000, texto });
  const lv562 = LV.llavesDeVeredictos([filaV(0, '# 8VOS DE FINAL'), filaV(10, 'Calíz 🆚 Leonar-T 🇲🇽'), filaV(20, 'Calíz'),
    filaV(30, 'Hirex🇨🇴 🆚 teito 🇨🇴'), filaV(40, 'teito'), filaV(50, '# 4TOS DE FINAL'), filaV(60, 'Calíz 🆚 teito 🇨🇴'), filaV(70, 'Calíz')]);
  ok('#veredictos también: «# 8VOS DE FINAL» y «# 4TOS DE FINAL» son octavos y cuartos (`escuchar.llaves_de_veredictos()`)',
    lv562.length === 1 && js(lv562[0].batallas.map((b) => b[0])) === js(['OCTAVOS', 'OCTAVOS', 'CUARTOS']),
    js(lv562.map((x) => x.batallas.map((b) => b[0]))));
  const fuenteLV = readFileSync(join(aqui, 'paginas', 'llave_vivo.js'), 'utf8');
  ok('llave_vivo.js sin lookbehind (Safari < 16.4 no lo entiende y tumba el archivo entero)', !/\(\?<[=!]/.test(fuenteLV),
    (fuenteLV.match(/.*\(\?<[=!].*/g) || []).join('\n'));
  const vs = [...fuenteLV.matchAll(/^  var (\w+)\s*=/gm)].map((m) => m[1]);
  ok('ningún var del IIFE se declara dos veces', vs.length === new Set(vs).size, vs.filter((x, i) => vs.indexOf(x) !== i).join());
}

// 🔍 LO QUE LA PÁGINA DECIDE COMO EL CICLO (auditoría de los lectores, 19/11/2026, punto 32). Quién pasó lo ata contra
// Python la parte 1b; acá, lo que sólo tiene la página: la línea del campeón que llega con la mención ya como `@nombre`, el
// ganador «disputado» que las apuestas no pagan, y la cuenta de difflib
console.log('\n10 · el parecido del ciclo, el campeón en medio de la línea y el ganador disputado\n');
{
  // el número de `difflib.SequenceMatcher(None, a, b).ratio()`, medido en Python: el orden de a y b cambia el número
  ok('el parecido es el de difflib: «saito»/«saitoblody» 0,667, «rizaz»/«rizas» 0,8, «teitorap»/«teito» 0,769, «jukan»/«yukan» 0,8',
    LV.parecidoNombre('SAITO', ['SAITO(blody)']) === null && LV.parecidoNombre('Rizaz', ['Rizas']) === 'Rizas'
      && LV.parecidoNombre('Teito rap', ['TEITO']) === 'TEITO' && LV.parecidoNombre('JUKAN', ['yukan']) === 'yukan'
      && LV.parecidoNombre('', ['x']) === null && LV.parecidoNombre('<@1>', ['<@2>']) === null,
    js([LV.parecidoNombre('SAITO', ['SAITO(blody)']), LV.parecidoNombre('Rizaz', ['Rizas'])]));
  ok('… y entre dos igual de parecidos, el que Python elige (el que va después): «abcd» entre «abce» y «abcf»',
    LV.parecidoNombre('abcd', ['abce', 'abcf']) === 'abcf', LV.parecidoNombre('abcd', ['abce', 'abcf']));
  // `get_close_matches('bcbab', ['bacbb'])` da [] y al revés ['bcbab']: el candidato es `a` y la palabra `b` (medido)
  ok('… y con el candidato y la palabra en el lugar de Python: «bcbab» no encuentra «bacbb», pero «bacbb» sí a «bcbab»',
    LV.parecidoNombre('bcbab', ['bacbb']) === null && LV.parecidoNombre('bacbb', ['bcbab']) === 'bcbab',
    js([LV.parecidoNombre('bcbab', ['bacbb']), LV.parecidoNombre('bacbb', ['bcbab'])]));
  // 🔑 la negrita sólo con tres que la confirman y ninguna que mienta (`escuchar._por_negrita()`; los tres, medidos en Python)
  const negr = (t) => LV.aLlave({ id: '1', texto: t }).rondas[0].b.map((b) => b[1]);
  const tN = '# CUARTOS\n[**ANA**] 🆚 [BEA]\n[**CAMI**] 🆚 [DORA]\n[**EVA**] 🆚 [FLOR]\n[GIA] 🆚 [%]\n# SEMIFINAL\n[ANA] 🆚 [CAMI]\n[ZZZ] 🆚 [HANA]\n';
  ok('la negrita dice quién ganó el cuarto que no sigue (EVA), si tres veces dijo la verdad; con dos, nada',
    js(negr(tN.replace('%', '**HANA**'))) === js(['ANA', 'CAMI', 'EVA', 'HANA']) && js(negr(tN.replace('%', 'HANA'))) === js(['ANA', 'CAMI', '', 'HANA']),
    js([negr(tN.replace('%', '**HANA**')), negr(tN.replace('%', 'HANA'))]));
  ok('… y nada si una vez mintió (la negrita en GIA y siguió HANA)',
    js(negr('# CUARTOS\n[**ANA**] 🆚 [BEA]\n[**CAMI**] 🆚 [DORA]\n[**EVA**] 🆚 [FLOR]\n[**GIA**] 🆚 [HANA]\n[**IRIS**] 🆚 [JUANA]\n' +
      '# SEMIFINAL\n[ANA] 🆚 [CAMI]\n[ZZZ] 🆚 [HANA]\n[IRIS] 🆚 [X]\n')) === js(['ANA', 'CAMI', '', 'HANA', 'IRIS']));
  const campeon = (lineaC, a, b) => {
    const L = LV.aLlave({ id: '1', texto: `# SEMIFINAL\n[${a}] vs [X1]\n[${b}] vs [X2]\n# FINAL\n[${a}] vs [${b}]\n${lineaC}\n` });
    const F = L && L.rondas.find((R) => R.r === 'Final');
    return F ? F.b[0][1] : '(sin final)';
  };
  // SNAKE INSIGNIA 4/8 (SR, #430, 08/10/2026) y GODZ (SR, #460, 12/10/2026), como llegan del vigía: la mención ya es
  // `@nombre`. El ciclo las carga con el padrón («por mención»); en vivo no terminaban (el apodo de Discord, cambiado)
  ok('SNAKE INSIGNIA 4/8 (#430): «1ER PUESTO: ┋ @juan//MCO» es MCO, el nombre en medio de la línea',
    campeon(' 1ER PUESTO: ┋ @juan//MCO \n 2DO PUESTO: ┋ @kal ', 'Global Hustler🇦🇷', 'MCO🇦🇷') === 'MCO🇦🇷',
    campeon(' 1ER PUESTO: ┋ @juan//MCO \n 2DO PUESTO: ┋ @kal ', 'Global Hustler🇦🇷', 'MCO🇦🇷'));
  ok('GODZ (#460): «<:CAMPEON1:…> ⋯ ⌞🇨🇴 @Prosu 🇨🇴⌝ ⋯ <:CAMPEON1:…>» es PROSU: el emoji es lo que marca la línea',
    campeon('<:CAMPEON1:1446236128779698288> ⋯ ⌞🇨🇴 @Prosu 🇨🇴⌝ ⋯ <:CAMPEON1:1446236128779698288>', 'PROSU 🇨🇴', 'ABYSSUS 🇵🇦')
      === 'PROSU 🇨🇴');
  ok('NO si la línea nombra a los dos finalistas: «@juan//MCO y ZETA» con ZETA en la final (sin ZETA, MCO)',
    campeon('1ER PUESTO: @juan//MCO y ZETA', 'ZETA', 'MCO') === '' &&
      campeon('1ER PUESTO: @juan//MCO y ZETA', 'Global Hustler', 'MCO') === 'MCO',
    js([campeon('1ER PUESTO: @juan//MCO y ZETA', 'ZETA', 'MCO'), campeon('1ER PUESTO: @juan//MCO y ZETA', 'Global Hustler', 'MCO')]));
  ok('NO un nombre de dos letras en medio de una palabra: «el gran prince» no es NC',
    campeon('CAMPEÓN: el gran prince', 'NC', 'LETRAS') === '', campeon('CAMPEÓN: el gran prince', 'NC', 'LETRAS'));
  ok('NO los números que el emoji se deja en la línea: «144» no es «<:CAMPEON1:1446236128779698288>»',
    campeon('<:CAMPEON1:1446236128779698288> ⋯ @otro ⋯', '144', 'ABYSSUS') === '',
    campeon('<:CAMPEON1:1446236128779698288> ⋯ @otro ⋯', '144', 'ABYSSUS'));
  ok('… y el tercer puesto no se lee así: «3ER PUESTO: el gran prince» no le da el 3.º a nadie',
    (() => {
      const L = LV.aLlave({ id: '1', texto: '# SEMIFINAL\n[NC] vs [ANA]\n[MCO] vs [BEA]\n# TERCER LUGAR\n[NC] vs [MCO]\n# FINAL\n[ANA] vs [BEA]\n3ER PUESTO: el gran prince del MCO2\n' });
      const T = L && L.rondas.find((R) => R.r === 'Tercer puesto');
      return T ? T.b[0][1] : '(sin)';
    })() === '');
  // 🎲 el «disputado»: se ve, pero no se paga (`ladoGanador()` de `bot/avisos.js`)
  const deG = (re) => { const c = casosG.find((x) => re.test(x.que)); return c ? LV.aLlave({ id: '1', texto: c.texto }) : null; };
  const lceu = deG(/RED BULL BATALLA \(11\/11/), ldds = deG(/31\/03\/2026/);
  const cuartosCeu = lceu ? lceu.rondas.find((R) => R.r === 'Cuartos').b : [];
  ok('RED BULL BATALLA (CEU, 11/11/2026): «Teito rap» gana su cuarto, pero «disputado»: el «TEITO» de las semis es del otro',
    js(cuartosCeu.map((b) => [b[1], b[4] || ''])) === js([['TEITO', ''], ['Teito rap', 'disputado'], ['', '']]),
    js(cuartosCeu.map((b) => [b[1], b[4] || ''])));
  const octDds = ldds ? ldds.rondas.find((R) => R.r === 'Octavos').b : [];
  ok('DDS (31/03/2026): «BLACK DEMON» pasa como «BLACK D MON» y nadie se lo disputa: «BLACK MOUSE» sigue con su nombre',
    octDds.some((b) => b[1] === 'BLACK DEMON' && !b[4]) && octDds.every((b) => !b[4]), js(octDds.map((b) => [b[1], b[4]])));
  ok('ganador por nombre exacto: nunca disputado', LV.aLlave({ id: '1', texto: '# CUARTOS\n[ANA] vs [BEA]\n[ANAA] vs [CAMI]\n# SEMIFINAL\n[ANA] vs [CAMI]\n' })
    .rondas[0].b.every((b) => !b[4]));
  // el revivido, como `escuchar._check_vivo_igual()`: la mención cruda no es «el mismo nombre» que otra mención
  const Lrev = LV.aLlave({ id: '1', texto: '# OCTAVOS\n[<@1>] vs [ANA]\n[<@3>] vs [BEA]\n# CUARTOS\n[<@1>] vs [BEA]\n[ANA] vs [CAMI]\n' });
  ok('el revivido no es la mención cruda: <@1> y ANA siguen los dos, así que «pasan 2» (la forma de COMPE CHOP, #656)',
    js(Lrev.rondas[0].b[0].slice(1, 3)) === js(['', 'pasan 2']), js(Lrev.rondas[0].b[0]));
  // la persona con otro nombre (`quien` de la página) no se lleva un nombre que alguien de la ronda reclama por parecido
  const q = (n) => ({ 'Park-Ji Sung': ['oasis'], 'OASYS': ['oasis'] }[String(n).trim()] || []);
  const Lq = LV.aLlave({ id: '1', texto: '# CUARTOS\n[Park-Ji Sung] vs [BEA]\n[OASIS] vs [CAMI]\n[DANI] vs [EVA]\n[FER] vs [GUS]\n' +
    '# SEMIFINAL\n[BEA] vs [OASYS]\n[DANI] vs [FER]\n' }, q);
  ok('«OASYS» es de «OASIS» por parecido, así que «Park-Ji Sung» no pasa por ser la misma persona (`escuchar._explicado()`)',
    js(Lq.rondas[0].b.map((b) => [b[1], b[2]])) === js([['BEA', ''], ['OASIS', ''], ['DANI', ''], ['FER', '']]),
    js(Lq.rondas[0].b.map((b) => [b[1], b[2]])));
}

// 🧩 EL CASILLERO SIN LLENAR NO ES NADIE (19/12/2026), con los mismos casos que `nombres.py --auto`
{
  const si = ['Ganador', 'GANADOR ', 'Ganador 5', 'Ganador batalla 4', 'Ganador semifinal 1', 'Ganador Semi 2', 'Ganador de la 2',
    'ganador de la otra previa', 'ganador de la ronda previa', 'Perdedor de la batalla 2', 'Winner 2', 'Winner match 3',
    'Ganador primera semifinal', 'Ganador grupo A', 'LLAVE 1', 'SEMI 1', 'SF1', 'FINAL', 'Por definir', '???'];
  const no = ['Meta', 'Semifinal 1. Meta', 'MC Ganador 2', 'Ganador kairon 1', 'Player (ganador edicion pasada)', 'g8', 'g8🇹🇼', 'AL3', 'DG4',
    'SK8', 'J19', 'Fix 17', 'HN 56', '7', '19', '23 🇨🇴', '71', '29', 'Final Boss', 'Cuarto', 'Octavio', 'Semi 🇦🇷', 'MC1', 'La Llave', 'Rival MC', ''];
  ok('el casillero sin llenar no es nadie; g8, AL3, DG4, SK8 y J19 son personas',
    si.every(LV.esCasillero) && !no.some(LV.esCasillero), js([si.filter((x) => !LV.esCasillero(x)), no.filter(LV.esCasillero)]));
  ok('de qué batalla viene', js(['Ganador semifinal 1', 'Ganador batalla 4', 'SF2', 'Perdedor semi 2', 'Ganador primera semifinal', 'Ganador',
    'ganador de la otra previa', 'Ganador grupo 2', 'Ganador cuarto 3'].map(LV.aQueApunta)) ===
    js([['SEMIFINALES', 1, false], ['', 4, false], ['SEMIFINALES', 2, false], ['SEMIFINALES', 2, true], ['SEMIFINALES', 1, false], null, null, null, ['CUARTOS', 3, false]]),
    js(['Ganador semifinal 1', 'Ganador cuarto 3'].map(LV.aQueApunta)));
  const de = (t) => LV.aLlave({ id: '1', texto: t }), r = (L, n) => L.rondas.find((R) => R.r === n).b.map((b) => [b[0].join(' / '), b[1]]);
  const A = de('# CUARTOS\n[Ana] vs [Bea]\n[Cami] vs [Dani]\n[Eva] vs [Fer]\n[Gala] vs [Hugo]\n# SEMIFINAL\n[Ana] vs [Dani]\n[Ganador 3] vs [Hugo]\n' +
    '# FINAL\n[Ganador 1] vs [Ganador 2]\n');
  ok('lo que no se sabe queda escrito en la página, no cuenta como rapero y no sale en los avisos',
    A.participantes === 8 && r(A, 'Final')[0][0] === 'Ganador 1 / Ganador 2' && !A.terminada &&
    js(r(LV.sinHuecos(A), 'Final')) === js([[' / ', '']]), js(A.rondas));
  const B = de('# CUARTOS\n[Ana] vs [Bea] ➔ Ganador: Ana\n[Cami] vs [Dani] ➔ Ganador: Dani\n[Eva] vs [Fer] ➔ Ganador: Eva\n[Gala] vs [Hugo] ➔ Ganador: Hugo\n' +
    '# SEMIFINAL\n[Ganador 1] vs [Ganador 2]\n[Eva] vs [Hugo] ➔ Ganador: Hugo\n# FINAL\n[Ganador 1] vs [Ganador 2]\nCAMPEÓN: Hugo\n');
  ok('cada casillero en su ronda: «Ganador 2» en semis es Dani (la 2.ª de cuartos) y en la final es Hugo (la 2.ª semi)',
    r(B, 'Semifinales')[0][0] === 'Ana / Dani' && js(r(B, 'Final')) === js([['Ganador 1 / Hugo', 'Hugo']]), js(B.rondas));
  const C = de('Cuartos \nJaber 🇪🇸 vs Temax 🇪🇸\n\nFIN 🇨🇱 vs Julda 🇨🇴\n\nSemifinal \n\nGanador (Jaber 🇪🇸) vs Ganador (Julda 🇨🇴)\n');
  const D = de('Semifinal 1\n(Cami 🇨🇴 & Dani 🇨🇱) VS (Eva 🇪🇸 & Fer 🇨🇱)\nSemifinal 2\n(Ana 🇪🇸 & Bea 🇵🇪) VS (Gala 🇦🇷 & Hugo 🇦🇷)\nGran Final\n' +
    '(Gala 🇦🇷 & Fer (suplente) 🇨🇱) VS (Cami 🇨🇴 & Dani 🇨🇱)\nGanador SF1 VS Ganador SF2\n🏆 CAMPEONES: (Gala 🇦🇷 & Fer (suplente) 🇨🇱)\n');
  ok('el renglón de plantilla abajo de la final de verdad no es otra final (WOF, #841)',
    js(r(D, 'Final')) === js([['Gala 🇦🇷, Fer 🇨🇱 / Cami 🇨🇴, Dani 🇨🇱', 'Gala 🇦🇷, Fer 🇨🇱']]), js(D.rondas));
  ok('COMPE DE FREESTYLE (WOF, 19/12/2026): «Ganador (Jaber 🇪🇸)» es Jaber', r(C, 'Semifinales')[0][0] === 'Jaber 🇪🇸 / Julda 🇨🇴', js(C.rondas));
}

console.log(mal ? `\n🔴 ${mal} mal\n` : '\n   todo ok\n');
process.exit(mal ? 1 : 0);
