// 🐉 La prueba de los comandos de tu cuenta en el estilo del dragón (bot/comandos_dragon_cuenta.js, 27/12/2026): cada estado de cada
// uno, sus botones de siempre, los topes de Discord y que ninguno sea público.   node bot/comandos_dragon_cuenta_prueba.mjs
import * as V from './vista.js';
import * as AP from './apodo.js';
import * as CU from './comandos_dragon_cuenta.js';
import { IMG, EMO } from './dragon_piezas.js';
V.MARCA.si = false;

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + JSON.stringify(extra).slice(0, 600) : '')); }
};
// lo que todavía no está subido se cuenta igual, con una dirección de mentira: si no, los topes se medirían con piezas de menos
const faltan = [...CU.IMAGENES.filter((k) => !IMG[k]), ...CU.ICONOS.filter((k) => !EMO[k])];
for (const k of CU.IMAGENES) IMG[k] = IMG[k] || 'https://example.com/' + k + '.webp';
for (const k of CU.ICONOS) EMO[k] = EMO[k] || '1500000000000000000';

const ID = '700000000000000001', CARA = 'https://example.com/cara.webp', SV = 'Servidor de Prueba';
const tx = V.textoV2, bot = (m) => V.piezas(m, 2), menu = (m) => V.piezas(m, 3)[0];
const usa = (m, k) => JSON.stringify(m).includes(IMG[k]);
const TODOS = [];
const ver = (nom, m) => { TODOS.push([nom, m]); return m; };

// ── /apodo ──
const p = AP.piezasDe([9, 26, 1, 'pa', 'A+', 'ABC', 'Nombre']);
const ap = (o) => CU.apodoMsg(Object.assign({ sv: SV, actual: '#9 | ABC | Nombre', base: 'Nombre', p, rige: 1, porque: 'el de siempre', hecho: '', uid: ID }, o));
let m = ver('apodo', ap());
ok(/estilo \*\*1\*\*/.test(tx(m)) && /el de siempre/.test(tx(m)) && ['#9 | ABC | Nombre', '26º | ABC | Nombre', '💎 | ABC | Nombre', '🇵🇦 | ABC | Nombre', 'A+ | ABC | Nombre', '`Nombre`']
  .every((x) => tx(m).includes(x)), '/apodo: el estilo que rige, por qué, y los seis armados con lo tuyo', tx(m));
ok(menu(m).custom_id === 'apo:x:x:' + ID && menu(m).options.length === 6 && menu(m).options.map((o) => o.value).join() === '1,2,3,4,5,6'
  && menu(m).options.filter((o) => o.default).map((o) => o.value).join() === '1', 'el menú de siempre, de quien lo pidió, con el que rige marcado', menu(m));
m = ver('apodo elegido', ap({ rige: 6, porque: 'lo elegiste tú', hecho: 'Listo: estilo **6** (Solo el nombre).', actual: 'Nombre' }));
ok(/Listo: estilo \*\*6\*\*/.test(tx(m)) && menu(m).options[5].default, 'al elegir, dice qué hizo en el mismo mensaje');
m = ver('apodo sin piezas', ap({ p: null, actual: '', base: 'Nuevo' }));
ok(/#\d+ \| \w+ \| Nuevo/.test(tx(m)) && /cuando compitas/.test(tx(m)) && /\(sin apodo\)/.test(tx(m)) && /Todavía no tienes número/.test(tx(m)) && /cuando compitas/.test(menu(m).options[0].description)
  && !/cuando compitas/.test(menu(m).options[5].description), 'sin piezas: el ejemplo de cada estilo con tu nombre, y que llegan al competir', tx(m));
m = ver('apodo le falta una', ap({ p: AP.piezasDe([0, 26, -1, '', '', '', 'Nombre']), rige: 2 }));
ok((tx(m).match(/te falta esa pieza/g) || []).length === 4, 'a quien le falta una pieza se le dice en cuál', tx(m));
m = ver('apodo larguísimo', ap({ actual: '`'.repeat(32), base: 'Ñ'.repeat(32), hecho: 'x'.repeat(400) }));
ok(!/```/.test(tx(m)), 'un apodo con acentos graves no rompe el mensaje');

// ── /foto ──
const foto = (o) => ver('foto ' + o.paso, CU.fotoMsg(o));
m = foto({ paso: 'libre', cara: CARA, hasta: '9 de octubre' });
ok(/quedó guardada/.test(tx(m)) && /9 de octubre/.test(tx(m)) && V.piezas(m, 11)[0].media.url === CARA, '/foto libre: guardada, hasta cuándo, y se ve al costado', tx(m));
ok(/hasta que empiece/.test(tx(foto({ paso: 'libre', cara: CARA, hasta: '' }))), 'sin fecha, hasta que empiece la temporada');
m = foto({ paso: 'lista', cara: CARA, temporada: 't1' });
ok(/foto de la T1/.test(tx(m)) && /congelada/.test(tx(m)) && usa(m, 't_fotoya'), 'la de la temporada queda congelada, y lo dice', tx(m));
m = foto({ paso: 'sin_anotar', cara: CARA, error: 'KV put() limit' });
ok(/quedó guardada/.test(tx(m)) && /no pude anotar/.test(tx(m)) && /KV put/.test(tx(m)), 'guardada sin la marca: lo dice con el error');
m = foto({ paso: 'usada', temporada: 't1' });
ok(/una por temporada/.test(tx(m)) && /T1/.test(tx(m)) && /cuando arranque la que sigue/.test(tx(m)) && /Premium/.test(tx(m)), 'ya la usaste: por qué, hasta cuándo y el Premium', tx(m));
ok(/No tienes foto puesta en Discord/.test(tx(foto({ paso: 'sin_foto' }))), 'sin foto en Discord: qué hacer');
m = foto({ paso: 'sin_verificar' });
ok(/verificado en DRA/.test(tx(m)) && !/no estás en la Liga/.test(tx(m)) && bot(m)[0].url === V.URL_VINCULAR, 'en la Lista sin verificar: «verifícate», no «no estás en la Liga»', tx(m));
ok(/no estás en la Liga/.test(tx(foto({ paso: 'fuera' }))), 'fuera de la Liga, lo dice');

// ── /verificar ──
const dg = (o) => Object.assign({ enDra: true, rol: false, paises: ['pa'] }, o);
const vf = (nom, o) => ver('verificar ' + nom, CU.verificarMsg(Object.assign({ cara: CARA }, o)));
m = vf('ya', { ya: true });
ok(/Ya estás verificado/.test(tx(m)) && usa(m, 't_verificado'), '/verificar a quien ya está');
m = vf('sin mirar', { sinMirar: true, enDra: false });
ok(/Ya te anoté/.test(tx(m)) && /te suma a/.test(tx(m)) && bot(m)[0].url === V.URL_VINCULAR && !/Ya estás/.test(tx(m)), 'sin poder mirar DRA: anotado, y a la página', tx(m));
ok(!/te suma a/.test(tx(vf('sin mirar en DRA', { sinMirar: true, enDra: true }))), 'escrito desde DRA no promete sumarte a DRA');
m = vf('fuera', { dg: { enDra: false, rol: false, paises: [] } });
ok(/no te encuentro/.test(tx(m)) && usa(m, 't_poco') && /Elige tu país/.test(tx(m)) && bot(m).length === 1, 'fuera de DRA: le faltan DRA y su país, con un botón que hace los dos', tx(m));
m = vf('sin país', { dg: dg({ paises: [] }) });
ok(/No encuentro tu \*\*país\*\*/.test(tx(m)) && /una cosa\*\*: elegir tu país/.test(tx(m)) && usa(m, 't_falta') && /bandera en el apodo/.test(tx(m)) && bot(m)[0].label === 'Elegirlo', 'sin país: sólo eso, y las tres maneras', tx(m));
m = vf('dos países', { dg: dg({ paises: ['ar', 'cl'] }) });
ok(/deja uno solo/.test(tx(m)) && /🇦🇷 🇨🇱/.test(tx(m)) && usa(m, 't_falta'), 'dos países: cuáles son y que deje uno', tx(m));
m = vf('reglas', { dg: dg(), pendiente: true });
ok(/aceptar las reglas/.test(tx(m)) && /Panamá/.test(tx(m)) && usa(m, 't_falta') && !/Estás en DRA/.test(tx(m)), 'sin aceptar las reglas de DRA', tx(m));
m = vf('reglas y país', { dg: dg({ paises: [] }), pendiente: true });
ok(/dos cosas\*\*: aceptar las reglas y elegir tu país/.test(tx(m)) && usa(m, 't_poco'), 'las dos a la vez: se dicen las dos', tx(m));
m = vf('revisa', { dg: dg(), revisa: true, vuelta: Date.UTC(2026, 11, 27, 20) });
ok(/lo revisa un admin/.test(tx(m)) && usa(m, 't_completo') && !/próxima vuelta/.test(tx(m)) && !/Te lo da el bot/.test(tx(m)), 'a quien revisa un admin no se le promete ni el rol ni la hora', tx(m));
m = vf('dimos', { dg: dg({ rol: true }), dimos: true, vuelta: Date.UTC(2026, 11, 27, 20) });
ok(/Te dimos el rol de \*\*Miembro\*\*/.test(tx(m)) && /Eres Miembro/.test(tx(m)) && /próxima vuelta arranca/.test(tx(m)) && usa(m, 't_verificado')
  && bot(m)[0].label === 'Síguelo en la página', 'si se lo dimos ahora: verificado, cuándo sale la tarjeta y dónde seguirlo', tx(m));
m = vf('con rol', { dg: dg({ rol: true }) });
ok(/Estás verificado en DRA/.test(tx(m)) && !/próxima vuelta/.test(tx(m)), 'con el Miembro de antes y sin la hora de la vuelta, no la inventa');
m = vf('completo', { dg: dg(), vuelta: Date.UTC(2026, 11, 27, 20) });
ok(/Lo tuyo está completo/.test(tx(m)) && usa(m, 't_completo') && /te lo da el bot solo/i.test(tx(m)), 'completo sin el Miembro: lo pone el bot', tx(m));
ok(/🇧🇷/.test(tx(vf('país fuera de la lista', { dg: dg({ paises: ['br'] }) }))), 'un país que no está en la lista: su bandera, sin inventar el nombre');

// ── /vincular, /website ──
m = ver('vincular', CU.vincularMsg({ k: '', cara: CARA }));
ok(bot(m).length === 1 && bot(m)[0].url === V.URL_VINCULAR && /DRA/.test(tx(m)) && /te espera/.test(tx(m)), '/vincular: UN botón a la página, que te suma a DRA', tx(m));
m = ver('vinculada', CU.vincularMsg({ k: 'mi nombre', nombre: 'Mi Nombre', cara: '' }));
ok(/ya está vinculada/.test(tx(m)) && /Mi Nombre/.test(tx(m)) && /\/r\/mi%20nombre$/.test(bot(m)[0].url), 'ya vinculada: quién es y su perfil');
m = ver('website', CU.websiteMsg());
ok(bot(m).length === 1 && bot(m)[0].url === V.PAGINAS + '/freestyle-rap/', '/website: el botón a la página');

// ── /notify ──
const lista = [{ sv: 'AAA', nombre: 'Uno' }, { sv: 'BBB', nombre: 'Dos' }, { sv: 'CCC', nombre: 'Tres' }];
const nt = (nom, o) => ver('notify ' + nom, CU.notifyMsg(Object.assign({ lista, aqui: 'AAA', nombreAqui: 'Uno', elegidos: null }, o)));
const act = (x) => bot(x).find((b) => b.style === 5).url;
m = nt('aquí', {});
ok(/\/freestyle-rap\/avisos\/AAA$/.test(act(m)) && menu(m).custom_id === 'ntf:svs' && bot(m).some((b) => b.custom_id === 'ntf:todos') && /celular o compu/.test(tx(m)) && /iPhone/.test(tx(m)),
  '/notify viene con el servidor de donde se escribió, el menú y «Todos»', act(m));
ok(/\/avisos\/AAA,CCC$/.test(act(nt('dos', { elegidos: ['AAA', 'CCC', 'ZZZ'] }))), 'lo elegido viaja en el link, y lo que no se escucha no');
m = nt('todos', { elegidos: [] });
ok(/\/avisos\/todos$/.test(act(m)) && !bot(m).some((b) => b.custom_id === 'ntf:todos') && !menu(m).options.some((o) => o.default), '«Todos»: el link en todos y sin ese botón');
ok(/\/avisos\/todos$/.test(act(nt('afuera', { aqui: '' }))) && /Todavía no se escuchan los eventos de \*\*Otro\*\*/.test(tx(nt('sin escuchar', { aqui: 'ZZZ', nombreAqui: 'Otro' }))),
  'fuera de la Liga, todos; en un servidor que no se escucha, lo dice');
m = nt('muchos', { lista: Array.from({ length: 40 }, (_, i) => ({ sv: 'S' + i, nombre: 'N'.repeat(120) })) });
ok(menu(m).options.length === 25 && menu(m).max_values === 25 && !V.piezas(nt('ninguno', { lista: [] }), 3).length, 'el menú nunca pasa de 25 ni sale vacío');

// ── /borrar-mis-datos ──
m = ver('borrar', CU.borrarMsg(ID));
ok(bot(m).map((b) => b.custom_id + b.style).join() === 'baja:no::' + ID + '2,baja:si::' + ID + '4', '/borrar-mis-datos pregunta: Cancelar gris, Borrar rojo', bot(m));
ok(/no se puede deshacer/.test(tx(m)) && ['perfil', 'foto', 'tarjetas', 'Puntos de Tienda', 'drops', 'Pase', 'crew', 'batallas grabadas', 'redes', 'votos', 'felicitaste', 'inscripciones', 'frases',
  'avisos', 'no te vuelva a sumar solo', 'resultados', 'admin'].every((x) => tx(m).includes(x)), 'dice que no se deshace, todo lo que se borra y lo que se queda', tx(m));
ok(m.components[0].accent_color === V.COLOR.rojo && !/\/[pc]_\w+/.test(JSON.stringify(m)) && !V.medir(m).problemas.length, 'rojo, sin dragón, y los botones afuera del recuadro', V.medir(m).problemas);
ok(/no borré nada/.test(tx(ver('borrar no', CU.borrarNoMsg()))) && /No pude terminar/.test(tx(ver('borrar mal', CU.borrarMalMsg(new Error('x'))))), 'cancelar y el error, cada uno con lo suyo');
ok(/Listo/.test(tx(ver('borrado', CU.borrarHechoMsg({ clave: 'x', r2: 7 })))) && /7 imágenes/.test(tx(CU.borrarHechoMsg({ clave: 'x', r2: 7 }))) && /una imagen/.test(tx(CU.borrarHechoMsg({ clave: 'x', r2: 1 })))
  && /No tenías perfil/.test(tx(ver('borrado sin perfil', CU.borrarHechoMsg({ clave: '', r2: 0 })))) && /no te vuelva a sumar/.test(tx(CU.borrarHechoMsg({ clave: '', r2: 0 }))), 'al terminar dice qué borró, y a quien no tenía perfil, también');

// ── lo de todos ──
const malos = TODOS.map(([n, x]) => [n, V.medir(x, { filasAdentro: true }).problemas]).filter((x) => x[1].length);
ok(!malos.length, `los ${TODOS.length} mensajes entran en los topes de Discord`, malos);
ok(TODOS.every(([, x]) => (x.flags & V.EFIMERO) && (x.flags & V.V2)), 'ninguno es público: sólo los ve quien los pide');
ok(TODOS.every(([, x]) => JSON.stringify(x.allowed_mentions) === '{"parse":[]}'), 'ninguno menciona a nadie');
const largos = TODOS.flatMap(([n, x]) => tx(x).split('\n').filter((l) => l.startsWith('## ')).map((l) => l.replace(/^## (<[^>]+> )?/, '')).filter((l) => l.length > 15).map((l) => n + ': ' + l));
ok(!largos.length, 'los títulos de las filas, hasta 15 letras', largos);
const feos = TODOS.filter(([, x]) => /\b(vos|tenés|podés|querés|elegí|poné|tocá|jugar|jugaste|juegues|cartas?)\b/i.test(tx(x))).map((x) => x[0]);
ok(!feos.length, 'en «tú», «competir» y «tarjeta»', feos);
ok(!TODOS.some(([, x]) => /undefined|null|NaN|\[object/.test(tx(x))), 'ningún hueco sin llenar');
ok(!faltan.length, 'cada imagen y cada ícono está subido (`python bot/carteles_dragon.py --subir <carpeta>`)', faltan);
console.log(`\n${bien} bien, ${fallas} mal`);
process.exit(fallas ? 1 : 0);
