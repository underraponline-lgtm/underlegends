// 📬🎨🎁 La prueba del buzón rehecho (28/11/2026): cómo se ve el mensaje del hilo (bot/buzon_vista.js) y los tres botones
// que dan algo (bot/buzon_botones.js), sin red ni Discord. La corre también bot/conectar_dra_prueba.mjs (la de CI).
//
//     node bot/buzon_prueba.mjs
//
// · el mensaje entra en Discord en el peor caso: ≤ 40 componentes, ≤ 4.000 letras, galerías ≤ 10, ≤ 5 filas, un solo azul;
// · cada aviso con su imagen (tu carta, el Drop, el cuadrito de su clase) y SIN imagen si no está en R2 (nunca una rota);
// · «Reclama tu drop diario»: los dos nuevos, ya reclamados (y cuándo vuelven, en ET), sin verificar, mitad y mitad;
// · «La vitrina de hoy»: cuatro piezas de verdad sin destapar las tapadas, con y sin las imágenes de esa versión, vacía,
//   cerrada;
// · «Mi tarjeta»: con carta (efímera), sin carta, sin el Worker;
// · el Worker: «un momento» con `pensando`, y sin él, «ya va» y la respuesta por el webhook: nunca un DM.
import * as V from './vista.js';
import * as BV from './buzon_vista.js';
import * as BB from './buzon_botones.js';
import * as BZ from './buzon.js';
import * as BAN from './buzon_banners.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// el link sin el `?de=` que cuenta de qué botón vino (25/12/2026)
const sinDe = (u) => String(u).split('?')[0];

const AQUI = path.dirname(fileURLToPath(import.meta.url));

export async function probar(ok) {
  const Q = '739338101603696681';
  const IMG = {
    FRANJAS: { avisos: 'https://x.r2.dev/paneles/buzon-franja-avisos-1.png', drop: 'https://x.r2.dev/paneles/d.png', vitrina: 'https://x.r2.dev/paneles/v.png' },
    CUADROS: Object.fromEntries(['personal', 'pase', 'tienda', 'libre', 'suplente', 'calificar', 'reporte', 'fondo', 'pedido', 'ref',
      'crew', 'racha', 'tuvideo', 'tapado'].map((k) => [k, 'https://x.r2.dev/paneles/buzon-cuadro-' + k + '.png'])),
    PIEZAS: { v: 'arte1', base: 'https://x.r2.dev/tienda/piezas/arte1/', ids: ['D8', 'AP2', 'C13', 'FF5', 'P5', 'C8', 'AP16', 'FR1'] },
  };
  const VACIO = { FRANJAS: {}, CUADROS: {}, PIEZAS: { v: '', base: '', ids: [] } };
  const T0 = Date.UTC(2026, 10, 28, 20, 5);   // 3:05 PM ET del 28/11
  const filasDe = (m) => (m.components || []).filter((c) => c.type === 1);
  const urls = (m) => JSON.stringify(m).match(/https:\/\/[^"]+/g) || [];

  // ── 1. el mensaje del hilo ────────────────────────────────────────────────────────────────────────────────────────
  const items = BZ.SIMULACION.map(([k, tipo, titulo, cuerpo, url], i) => ({ clave: 'sim:' + k, tipo, titulo, cuerpo, url, t: T0 - i * 60000 }));
  const ctx = { clave: 'dlx', cs: ['servidor', 'temporada'], ahora: T0 };
  const FA = { filasAdentro: true };
  const m = BV.mensajeHilo(Q, items, ctx, IMG);
  const md = V.medir(m, FA);
  ok(!md.problemas.length && md.componentes <= 40 && md.letras <= 4000, 'el hilo entra en Discord con los 15 avisos (' + md.componentes + ' componentes, ' + md.letras + ' letras)', md.problemas.join(' · '));
  ok(V.medir(m).problemas.every((p) => p === 'una fila de botones adentro del recuadro'),
    'lo único que rompe la regla de bot/vista.js es la fila de cada aviso adentro del recuadro (a propósito: el botón va debajo de SU aviso)');
  ok(filasDe(m).length <= 5 && V.piezas(m, 12).every((g) => g.items.length >= 1 && g.items.length <= 10), '≤ 5 filas afuera y cada galería con 1 a 10');
  ok(V.piezas(m, 1).every((f) => (f.components || []).length <= 5), 'ninguna fila (adentro o afuera) pasa de 5');
  ok(md.azules === 1 && V.piezas(m, 2).find((b) => b.style === 1).custom_id === 'bzn:drop', 'un solo azul: «Reclama tu drop diario»');
  const ids = V.piezas(m, 2).map((b) => b.custom_id).filter(Boolean);
  ok(['bzn:drop', 'bzn:vit', 'bzn:visto', 'bzn:no'].every((x) => ids.includes(x)), 'lo que da algo (drop y vitrina), «Ya lo vi» y «No me avises más»');
  ok(/\/paneles\/buzon-ban-/.test(V.piezas(m, 12)[0].items[0].media.url), 'arriba de todo, el banner (bot/buzon_banners.js)');
  // 🔘 el botón de CADA aviso, debajo de ese aviso (adentro del recuadro): sección, y después su fila
  const caja = m.components.find((c) => c.type === 17).components;   // (la línea de la mención va afuera, arriba)
  const visibles = items.slice(0, BV.ITEMS_MAX);
  const sinEmo = (t) => t.replace(/^\S+\s/, '');
  // su botón: debajo (con imagen al costado) o al costado (sin imagen: el accesorio de la sección)
  const debajo = (k) => { const j = caja.findIndex((c) => [9, 10].includes(c.type) && JSON.stringify(c).includes(JSON.stringify(sinEmo(visibles[k].titulo)).slice(1, -1)));
    if (j < 0) return null;
    if (caja[j].accessory && caja[j].accessory.type === 2) return caja[j].accessory;
    return caja[j + 1] && caja[j + 1].type === 1 ? caja[j + 1].components[0] : null; };
  ok(visibles.length === BV.ITEMS_MAX && visibles.every((it, k) => debajo(k) || visibles.slice(0, k).some((x) => [].concat(BV.accionDe(x) || []).some((b) => b.custom_id && b.custom_id === (BV.accionDe(it) || {}).custom_id))),
    'los ' + BV.ITEMS_MAX + ' avisos que entran, cada uno con SU botón (debajo, o al costado si no hay imagen; el repetido, una vez)');
  ok(caja.filter((c) => c.type === 9).every((c) => c.accessory && c.accessory.type === 11),
    'cada aviso con una imagen al costado (la de eso, o el ícono de su clase) y su botón debajo');
  ok(BV.iconoDe({ tipo: 'libre' }) === 'https://underlegends.pages.dev/discord/buzon/libre.png?v=1' && BV.iconoDe({ tipo: 'personal', titulo: '📈 Subiste a rango A' }) === 'https://underlegends.pages.dev/discord/buzon/rango.png?v=1'
    && Object.values(BV.ICONOS).every((k) => fs.existsSync(path.join(AQUI, 'paginas', 'discord', 'buzon', k + '.png'))) && fs.existsSync(path.join(AQUI, 'paginas', 'discord', 'buzon', 'rango.png')),
  '🔣 el ícono de cada clase (la corona para el rango) está en bot/paginas/discord/buzon/ (lo sirve Pages)');
  ok(debajo(0).custom_id === 'bzn:card' && BV.accionDe(items[1]).custom_id === 'bzn:card', 'la tarjeta y el rango: «Mi tarjeta» (la de /card)');
  ok(V.piezas(m, 2).filter((b) => b.custom_id === 'bzn:card').length === 1, '🔴 pero el mismo botón una sola vez: repetido, Discord rechaza el mensaje entero (50035)');
  {
    const rep = [1, 2, 3].map((n) => ({ clave: 'pase:' + n, tipo: 'pase', titulo: '🎟️ Nivel ' + n, cuerpo: '', url: '', t: T0 - n }));
    const mr = BV.mensajeHilo('739338101603696681', rep, { ahora: T0 });
    ok(!V.medir(mr, { filasAdentro: true }).problemas.length && V.piezas(mr, 2).filter((b) => b.custom_id === 'pse:pase').length === 1,
      '🔴 tres avisos del Pase: un solo «Mi Pase», y el mensaje entra', V.medir(mr, { filasAdentro: true }).problemas.join(' · '));
    ok(V.medir({ components: [V.fila(V.boton('a', 'x:1'), V.boton('b', 'x:1'))] }).problemas.some((p) => /repetido/.test(p)), 'y `medir()` lo ve');
    // 🎨 el banner de arriba (Dlx, 09/12: «usar siempre el mismo aburre también»)
    const ban = { TEMAS: { revancha: ['R0', 'R1'], pase: ['P0'] }, GENERALES: { dra: ['D0', 'D1', 'D2'], ffa: ['F0'] } };
    const ll = { clave: 'rg:rev:1', tipo: 'llamado', titulo: '⚔️ Molusco te pide la revancha' }, ps = rep[0], cr = { clave: 'x', tipo: 'crew', titulo: 'x' };
    ok(/^R/.test(BV.bannerDe('1', [ps, ll], {}, ban)) && BV.bannerDe('1', rep, {}, ban) === 'P0' && BV.bannerDe('1', [ps, cr], { sv: 'FFA' }, ban) === 'F0'
      && /^D/.test(BV.bannerDe('1', [cr], { sv: 'ZZZ' }, ban)), '🎨 el banner: el del aviso fuerte; el de todo el hilo; si no, el de SU servidor');
    const dias = [0, 1, 2, 3].map((d) => BV.bannerDe('1', [cr], { sv: 'DRA', ahora: T0 + d * 86400e3 }, ban));
    ok(dias.every((x, i) => !i || x !== dias[i - 1]), '🎨 y uno distinto cada día', dias.join());
    ok(BV.bannerDe('1', [cr], {}, {}) === '', '🎨 sin banners dibujados, la franja de siempre');
    const real = Object.values(BAN.TEMAS).concat(Object.values(BAN.GENERALES)).flat();
    ok(real.length >= 40 && real.every((u) => /^https:\/\/pub-.*\.r2\.dev\/paneles\/buzon-ban-/.test(u)) && BV.TEMAS_FUERTES.every((t) => (BAN.TEMAS[t] || []).length),
      '🎨 los banners de verdad están en R2, y cada tema fuerte tiene el suyo', String(real.length));
    const a2 = BV.accionDe(ll);
    ok(a2.length === 2 && a2[0].custom_id === 'evn:v-comp' && a2[1].style === 5, '⚔️ te piden la revancha: «Anotarme» y los eventos de hoy');
  }
  ok(debajo(2).custom_id === 'dd:mis', 'los drops: «Abrir mis drops» (el de /drops)');
  ok(debajo(3).custom_id === 'pse:pase', 'el Pase: «Mi Pase» (el de #pase-rapero)');
  ok(sinDe(debajo(4).url) === 'https://underlegends.pages.dev/freestyle-rap/' && /reto/.test(debajo(4).label), 'el reto de una batalla libre: «Ver el reto», a tu Inicio');
  ok(!ids.includes('bzn:card') || V.piezas(m.components[m.components.findIndex((c) => c.type === 17) + 1], 2).every((b) => b.custom_id !== 'bzn:card'),
    '«Mi tarjeta» no se repite abajo si un aviso ya la trae (la fila de abajo, sin lo redundante)');
  ok(!(m.components.slice(1).some((f) => (f.components || []).some((b) => b.style === 5))), 'ya no hay una fila de links repetidos abajo de todo');
  // las acciones de cada clase (con los avisos de la simulación, que tienen la forma de los de verdad)
  const A = Object.fromEntries(items.map((it) => [it.tipo + '|' + it.clave, BV.accionDe(it)]));
  const de = (k) => A[Object.keys(A).find((x) => x.endsWith('|sim:' + k))];
  ok(de('cal:512').type === 3 && de('cal:512').custom_id === 'bzn:nota:512' && de('cal:512').options.length === 5
    && de('cal:512').options.map((o) => o.value).join() === '1,2,3,4,5', 'calificar: un menú del 1 al 5 que califica AHÍ (`bzn:nota:<evento>`)');
  ok(sinDe(de('tv:ul-ch20261127-1').url) === 'https://underlegends.pages.dev/freestyle-rap/videos/ul-ch20261127-1' && /video/i.test(de('tv:ul-ch20261127-1').label),
    'tu batalla con video: «Ver video», a ese video');
  ok(BV.accionDe({ tipo: 'tuvideo', url: 'https://youtu.be/iWJg14GNxKY' }).url === 'https://www.youtube.com/watch?v=iWJg14GNxKY', 'y si el video es de YouTube, a YouTube');
  ok(/anuncio/.test(de('sup:1574235120339132426:dlx').label) && /llave/.test(de('reporte:512').label) && sinDe(de('reporte:512').url).endsWith('/llave/512'),
    'el cupo: «Ver el anuncio»; la llave corregida: «Ver la llave», a ESA llave');
  ok(sinDe(de('tcol:dragon').url).endsWith('/freestyle-rap/inventario') && /colecci/.test(de('tcol:dragon').label), 'la colección completada: «Ver mi colección»');
  ok(de('racha') === null, 'la racha no tiene nada que hacer (su link es la portada): sin botón');
  ok(Object.values(A).filter(Boolean).flat().every((b) => (b.type === 3 || b.style === 5) ? (b.type === 3 || /^https:\/\//.test(b.url)) : /^(bzn|dd|pse|evn|rg|pos|sw|ecr|dr):/.test(b.custom_id)),
    'cada acción: un link entero, o un botón que el Worker contesta (bzn:, dd:, pse:, evn:, rg:, pos:, sw:, ecr:, dr:)');
  // 🖼️ la imagen de cada aviso: LA DE ESO, y el cuadrito sólo si no hay nada
  const im = (it, c = {}) => BV.imagenDe(it, Object.assign({ ahora: T0 }, c), IMG);
  const minis = V.piezas(m, 11).map((x) => x.media.url);
  ok(minis[0] === 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/dlx/servidor.webp?v=20261128', 'el de tu tarjeta Servidor: TU carta de Servidor, con el día ET de sello', minis[0]);
  ok(minis[2] === BV.gifDrop('drop', 'entra', 0), 'el de los drops: el Drop de verdad');
  ok(minis[3] === 'https://underlegends.pages.dev/discord/pase/pdt.png?v=1', 'el del Pase que da Puntos: la pegatina de los Puntos (la del Pase), no el cuadrito');
  const cal = items.find((x) => x.tipo === 'calificar'), tv = items.find((x) => x.tipo === 'tuvideo'), tc = items.find((x) => x.tipo === 'tienda');
  ok(im(cal, { svs: { [cal.clave]: 'CH' } }) === 'https://underlegends.pages.dev/logos/ch.webp' && im(cal) === 'https://underlegends.pages.dev/discord/buzon/calificar.png?v=1',
    'calificar: el logo del servidor del evento; sin saber cuál, el ícono de la estrella (nunca un cuadrito con una palabra)');
  ok(V.piezas(m, 11).every((x) => !Object.values(IMG.CUADROS).includes(x.media.url)), 'ningún aviso lleva un cuadrito con una palabra («TIENDA», «NOTA»…)');
  ok(im({ tipo: 'suplente', clave: 'sup:9:1' }, { imgs: { 'sup:9:1': 'https://x.r2.dev/afiches/9.jpg' }, svs: { 'sup:9:1': 'CH' } }) === 'https://x.r2.dev/afiches/9.jpg',
    'el cupo: el afiche del evento antes que el logo de su servidor');
  ok(im({ tipo: 'crew', clave: 'c' }, { imgs: { c: 'https://x.r2.dev/logos-crews/a.png' } }) === 'https://x.r2.dev/logos-crews/a.png' && im({ tipo: 'crew', clave: 'c' }) === 'https://underlegends.pages.dev/discord/buzon/crew.png?v=1',
    'la crew: su logo; sin logo subido, el escudo');
  ok(im({ tipo: 'fondo', clave: 'foto-carta', titulo: '📸 Tu foto de tarjeta, aprobada' }, { clave: 'dlx', cs: ['servidor'] }).includes('/dlx/servidor.webp'),
    'la foto de tarjeta aprobada: tu carta (que se vuelve a dibujar con ella)');
  ok(im(tv, { portadas: { 'ul-ch20261127-1': 'https://x.r2.dev/reels/ch/1.jpg' } }) === 'https://x.r2.dev/reels/ch/1.jpg'
    && im({ tipo: 'tuvideo', url: 'https://youtu.be/iWJg14GNxKY' }) === 'https://i.ytimg.com/vi/iWJg14GNxKY/hqdefault.jpg',
  'tu batalla con video: la portada del short, o la miniatura de YouTube');
  ok(im(tc, { piezas: { [tc.clave]: ['NO_EXISTE', 'C13'] } }) === 'https://x.r2.dev/tienda/piezas/arte1/C13.png' && im(tc) === 'https://underlegends.pages.dev/discord/buzon/tienda.png?v=1',
    'la colección: la primera pieza suya que está dibujada; sin ninguna, el ícono de la Tienda');
  ok(im({ tipo: 'suplente', clave: 'sup:1:2' }, { svs: { 'sup:1:2': 'zz' } }) === 'https://underlegends.pages.dev/discord/buzon/cupo.png?v=1', 'un servidor sin logo en Pages: el ticket del cupo (nunca una rota)');
  ok(BV.LOGOS.every((s) => fs.existsSync(path.join(AQUI, 'paginas', 'logos', s + '.webp'))), 'cada logo que se nombra está en bot/paginas/logos/');
  const tx = V.textoV2(m);
  ok(tx.includes('<@' + Q + '>') && tx.includes(items.length + ' avisos nuevos') && tx.includes('28/11 · 3:05 PM ET') && tx.includes((items.length - BV.ITEMS_MAX) + ' avisos más'),
    'la mención, cuántos, la hora del este de cada uno y lo que no entra queda «en la campana»');
  ok(!/\d{1,2}:\d{2} (AM|PM)(?! ET)/.test(tx), 'toda hora dice ET');
  ok(tx.includes('__***¡Hola!***__') && tx.includes('<:D_PuntoBlanco_UL:') && tx.includes('▬▬▬') && tx.includes('**__Desbloqueaste tu tarjeta Servidor__**')
    && tx.includes('<:ul2_icon_UL:') && tx.includes('<a:dragon') === false && tx.includes('<:1E_Dragon1_UL:') && tx.includes('**__+150 Puntos de Tienda__**'),
  '🎀 con la decoración de DRA: el saludo, el punto blanco, la línea, cada título con el emoji de DRA de su clase y en negrita subrayada, lo que vale resaltado');
  ok(BZ.SIMULACION.every(([k, tipo, titulo, cuerpo]) => { const t = BV.textoAviso({ tipo, titulo, cuerpo, t: T0 });
    return /^\S+ \*\*__/.test(t) && t.includes('\n> '); }),
  'los 15 tipos: su emoji (el de DRA de su clase, o el suyo), título en **__negrita subrayada__** y el cuerpo en una cita');
  ok(!JSON.stringify(m).includes('estrella_gif_UL'), 'nunca la «estrella» de DRA (es un pentagrama negro)');
  ok(!/[—–]/.test(JSON.stringify(m)), 'ni una raya larga');
  // sin las imágenes en R2: ninguna pieza rota, nada vacío
  const m0 = BV.mensajeHilo(Q, items, { ahora: T0 }, VACIO);
  ok(!V.medir(m0, FA).problemas.length && V.piezas(m0, 12).every((g) => /buzon-ban-/.test(g.items[0].media.url)) && urls(m0).every((u) => u.length > 12)
    && V.piezas(m0, 11).every((x) => !/r2\.dev\/paneles\//.test(x.media.url)),
  'sin bot/buzon_img.js publicado: el banner y nada más, sin cuadritos (sólo lo que ya existe: el Drop, las pegatinas del Pase), nada roto');
  // el peor caso: títulos y cuerpos larguísimos
  const largos = Array.from({ length: 6 }, (_, i) => ({ tipo: 'personal', titulo: 'W'.repeat(400), cuerpo: 'x'.repeat(5000), t: T0, url: '/x' + i }));
  const ml = BV.mensajeHilo(Q, largos, { clave: 'k', ahora: T0 }, IMG);
  ok(!V.medir(ml, FA).problemas.length, 'el peor caso de texto también entra', V.medir(ml, FA).problemas.join());
  // el peor caso de piezas: 15 avisos de calificar (cada uno con su menú)
  const cals = Array.from({ length: 15 }, (_, i) => ({ clave: 'cal:' + (500 + i), tipo: 'calificar', titulo: '⭐ ¿Qué tal estuvo X' + i + '?', cuerpo: 'y', url: '/freestyle-rap/llave/' + (500 + i), t: T0 }));
  const mc = BV.mensajeHilo(Q, cals, { ahora: T0 }, IMG);
  ok(!V.medir(mc, FA).problemas.length && V.piezas(mc, 3).length === BV.ITEMS_MAX, 'quince para calificar: entran ' + BV.ITEMS_MAX + ', cada uno con su menú, y el resto queda en la campana');
  // y por buzon.js (la ronda)
  const mb = BZ.mensajeHilo(Q, items, { clave: 'dlx', cs: ['competitivo'], ahora: T0 });
  ok(!V.medir(mb, FA).problemas.length && V.piezas(mb, 2).some((b) => b.custom_id === 'bzn:card'), 'buzon.mensajeHilo() usa el mensaje nuevo');
  // las imágenes de verdad que busca la ronda: el servidor del evento y la pieza de la colección
  const oFalso = { leer: (k) => (k === 'tienda_cat' ? { colecciones: { dragon: { premio: 'P9', piezas: ['D8'] } } } : null),
    sql: { exec: (q, x) => ({ toArray: () => (/ev_gente/.test(q) && x === '512' ? [{ sv: 'CH' }] : /FROM avisos/.test(q) ? [{ cuerpo: '{"sv":"FFA"}' }] : []) }) } };
  const ex = BZ.extrasDe(oFalso, items);
  ok(ex.svs['sim:cal:512'] === 'CH' && ex.svs['sim:reporte:512'] === 'CH' && ex.svs['sim:sup:1574235120339132426:dlx'] === 'FFA'
    && JSON.stringify(ex.piezas['sim:tcol:dragon']) === '["P9","D8"]', 'extrasDe(): el servidor de cada evento (ev_gente, el anuncio) y las piezas de la colección', JSON.stringify(ex));
  ok(JSON.stringify(BZ.extrasDe({ sql: { exec: () => { throw new Error('sin tabla'); } }, leer: () => null }, items)) === '{"svs":{},"piezas":{},"imgs":{}}',
    'sin las tablas: nada (cada aviso va sin imagen), nunca un error');
  const oImg = { persona: (k) => (k === 'p:konan' ? '{"cs":["servidor","competitivo"]}' : k === 'p:otro' ? '{"cs":["servidor"]}' : null),
    claveDe: (q) => (q === '222222222222222222' ? 'otro' : ''),
    sql: { exec: (q, a) => ({ toArray: () => (/FROM posts/.test(q) ? [{ cuerpo: '{"vis":{"img":"https://x.r2.dev/afiches/1.jpg"}}' }]
      : /FROM crews/.test(q) && a === 'c1' ? [{ logo: 'https://x.r2.dev/logos-crews/c1.png' }] : /FROM crews/.test(q) ? [{ logo: 'esc:dragon' }]
        : /FROM fondos/.test(q) ? [{ url: 'https://x.r2.dev/fondos/q.webp' }] : []) }) } };
  const ex2 = BZ.extrasDe(oImg, [
    { clave: 'sup:1574235120339132426:x', tipo: 'suplente' }, { clave: 'crew-prueba:c1', tipo: 'crew' }, { clave: 'crew-nueva:Dragones', tipo: 'crew' },
    { clave: 'fondo', tipo: 'fondo', titulo: '🖼️ Tu fondo ya se ve', quien: Q }, { clave: 'fondo', tipo: 'fondo', titulo: '🖼️ Tu fondo no se aprobó', quien: Q },
    { clave: 'libre:9', tipo: 'libre', cara: 'konan' }, { clave: 'ref:jugo:222222222222222222', tipo: 'ref' }], T0);
  ok(ex2.imgs['sup:1574235120339132426:x'] === 'https://x.r2.dev/afiches/1.jpg' && ex2.imgs['crew-prueba:c1'] === 'https://x.r2.dev/logos-crews/c1.png'
    && !ex2.imgs['crew-nueva:Dragones'] && ex2.imgs.fondo === 'https://x.r2.dev/fondos/q.webp'
    && ex2.imgs['libre:9'] === BV.R2 + '/konan/competitivo.webp?v=20261128' && ex2.imgs['ref:jugo:222222222222222222'] === BV.R2 + '/otro/servidor.webp?v=20261128',
  'imgs: el afiche del cupo, el logo de la crew (un escudo armado no es una imagen), tu fondo aprobado, la carta de quien te retó y la de tu invitado', JSON.stringify(ex2.imgs));
  ok(BV.cartaDeAviso({ titulo: '📈 Subiste a rango A' }, ['servidor', 'competitivo']) === 'competitivo'
    && BV.cartaDeAviso({ titulo: 'Desbloqueaste tu tarjeta Temporada' }, ['temporada']) === 'temporada'
    && BV.cartaDeAviso({ titulo: 'x' }, []) === '', 'qué carta va al lado: la que nombra, la del rango, o ninguna si no tiene');

  // ── 2. las horas ──────────────────────────────────────────────────────────────────────────────────────────────────
  ok(BV.medianocheET(T0) === Date.UTC(2026, 10, 29, 5) && BV.medianocheET(Date.UTC(2026, 6, 10, 15)) === Date.UTC(2026, 6, 11, 4),
    'la próxima medianoche del este, con y sin horario de verano');
  ok(BV.falta(3 * 3600000 + 20 * 60000) === 'en 3 h 20 min' && BV.falta(45 * 60000) === 'en 45 min', '«en 3 h 20 min»');
  try {
    const W = await import('./worker.js');
    ok(['abre', 'entra', 'titulo'].every((e) => W.gifDrop('drop', e, 3, 'Garra Dorada') === BV.gifDrop('drop', e, 3, 'Garra Dorada')),
      'el GIF del Drop sale de la misma regla que /drops (gifDrop de worker.js)');
  } catch (e) { ok(false, 'no pude importar worker.js', String(e).slice(0, 200)); }

  // ── 3. «Reclama tu drop diario» ───────────────────────────────────────────────────────────────────────────────────
  const envCon = (rutas) => {
    const pedidos = [];
    return { pedidos, KV: { get: async (k) => (k === 'd:' + Q ? 'dlx' : null) },
      AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => {
        const r = String(u).split('/').pop(), b = JSON.parse(op.body);
        pedidos.push([r, b]);
        return new Response(JSON.stringify(typeof rutas[r] === 'function' ? rutas[r](b) : rutas[r] || { error: 'x' }));
      } }) } };
  };
  const abierto = (rz, extra) => Object.assign({ ok: true, id: 1, tipo: 'drop', rareza: rz, nombre: BV.RAREZAS[rz], puntos: 1500, titulo: '' }, extra);
  let env = envCon({ 'tienda-accion': abierto(1), 'pase-dia': abierto(3, { star: false, dia: {} }) });
  let r = await BB.reclamarDrop(env, Q, T0, IMG);
  let t = V.textoV2(r);
  ok(env.pedidos[0][0] === 'tienda-accion' && env.pedidos[0][1].accion === 'drop' && env.pedidos[0][1].de === 'dlx' && env.pedidos[1][0] === 'pase-dia',
    'pide el drop del día de la Tienda (con su perfil) y el del Pase: las reglas son las de la página');
  ok(t.includes('Tus 2 drops del día') && t.includes('Disco de Oro') && t.includes('Ya está en tu Inventario') && t.includes('12:00 AM ET** (en 8 h 55 min)'),
    'los dos nuevos: qué salió, «ya está en tu Inventario» y cuándo salen los próximos (ET)', t);
  ok(V.piezas(r, 12)[0].items[0].media.url === BV.gifDrop('drop', 'abre', 3) && (r.flags & V.EFIMERO) && !V.medir(r).problemas.length,
    'con el GIF de la mejor rareza, efímero y entra');
  env = envCon({ 'tienda-accion': { error: 'ya', estado: 409 }, 'pase-dia': abierto(2, { ya: true }) });
  t = V.textoV2(await BB.reclamarDrop(env, Q, T0, IMG));
  ok(t.includes('Ya reclamaste tu drop de hoy') && t.includes('Vinilo') && t.includes('12:00 AM ET'), 'ya reclamados: lo que salió y cuándo vuelve', t);
  env = envCon({ 'tienda-accion': { error: 'verificate' }, 'pase-dia': { error: 'no_miembro' } });
  r = await BB.reclamarDrop(env, Q, T0, IMG);
  ok(V.textoV2(r).includes('Miembros de DRA') && V.piezas(r, 2).some((b) => V.sinOrigen(b.url) === V.URL_VINCULAR) && (r.flags & V.EFIMERO),
    'sin verificar: no se reclama nada y lleva el botón para vincularte');
  env = envCon({ 'tienda-accion': { error: 'ya' }, 'pase-dia': abierto(0, { star: true, titulo: 'Lengua de Fuego', puntos: 0 }) });
  r = await BB.reclamarDrop(env, Q, T0, IMG);
  t = V.textoV2(r);
  ok(t.includes('Star Dragon') && t.includes('Lengua de Fuego') && t.includes('El de la Tienda ya lo reclamaste hoy')
    && V.piezas(r, 12)[0].items[0].media.url === BV.gifDrop('star', 'titulo', 0, 'Lengua de Fuego'), 'uno nuevo (el Star del domingo, con título) y el otro ya: los dos se dicen');
  r = await BB.reclamarDrop(envCon({}), Q, T0, IMG);
  ok(V.textoV2(r).includes('prueba de nuevo'), 'el objeto no contesta: «prueba de nuevo»');

  // ── 4. «La vitrina de hoy» ────────────────────────────────────────────────────────────────────────────────────────
  const cat = { precios: [1500, 4000, 10000, 25000, 60000, 100000], desc: { prem: 0.8 }, gratis: {},
    vitrina: { ids: ['D8', 'AP2', 'C13', 'FF5', 'P5', 'C8', 'AP16', 'FR1'] },
    piezas: { D8: { c: 'deco', r: 1, t: [], n: 'Bandana' }, AP2: { c: 'aro', r: 1, t: [], n: 'País · Chile' }, C13: { c: 'carta', r: 2, t: [], n: 'Aerosol' },
      FF5: { c: 'ff', r: 2, t: [], n: 'Holográfico' }, P5: { c: 'perfil', r: 4, t: [], n: 'Entrada «Reflector»' }, C8: { c: 'carta', r: 4, t: [], n: 'Borde de fuego' },
      AP16: { c: 'aro', r: 1, t: [], n: 'País · Honduras' }, FR1: { c: 'fr', r: 3, t: [], n: 'Oro' } } };
  const S = { ok: true, abierta: true, cat, arte_v: 'arte1', yo: { prem: false, regalos_dia: { n: 5, ab: { 1: { k: 'pieza', p: 'AP2', desc: 20, precio: 3200 } } } } };
  const vv = BB.vitrinaDe(S, T0, IMG);
  ok(vv.piezas.map((x) => x.id).join() === 'AP2,C8,AP16,FR1' && vv.tapadas === 4, 'cuatro piezas de verdad: las que no tapa un regalo y la que ya destapaste; las tapadas no se destapan acá');
  let mv = BB.mensajeVitrina(S, T0, IMG);
  const gal = V.piezas(mv, 12);
  ok(gal.length === 2 && gal[0].items[0].media.url === IMG.FRANJAS.vitrina && gal[1].items.length === 4
    && gal[1].items[0].media.url === 'https://x.r2.dev/tienda/piezas/arte1/AP2.png', 'la franja y una galería con sus cuatro imágenes');
  t = V.textoV2(mv);
  ok(t.includes('~~4.000~~ **3.200** PdT · tu oferta −20 %') && t.includes('**Borde de fuego** · Efecto de carta · Micrófono de Oro: **60.000** PdT')
    && t.includes('4 artículos tapados') && t.includes('12:00 AM ET'), 'nombre, lugar, rareza y precio (con tu oferta), las tapadas y cuándo cambia', t);
  ok(V.piezas(mv, 2).some((b) => V.sinOrigen(b.url) === BB.URL_TIENDA && /Ver más/.test(b.label)) && (mv.flags & V.EFIMERO) && !V.medir(mv).problemas.length,
    '«Ver más en la Tienda», efímero, y entra');
  mv = BB.mensajeVitrina(Object.assign({}, S, { arte_v: 'otro' }), T0, IMG);
  ok(V.piezas(mv, 12).length === 1 && !V.medir(mv).problemas.length && V.textoV2(mv).includes('Aerosol') === false && V.textoV2(mv).includes('Borde de fuego'),
    'si el arte cambió de versión y no se dibujó: sin imágenes de piezas (nunca una rota), con la lista igual');
  ok(BB.vitrinaDe(Object.assign({}, S, { yo: { prem: true, regalos_dia: { n: 0, ab: {} } } }), T0, IMG).piezas[1].precio === 3200, 'con Premium, su descuento');
  ok(V.textoV2(BB.mensajeVitrina({ ok: true, abierta: true, cat: Object.assign({}, cat, { vitrina: { ids: [] } }) }, T0, IMG)).includes('todavía no está'),
    'la vitrina vacía: lo dice, con el link a la Tienda');
  ok(V.textoV2(BB.mensajeVitrina({ ok: true, abierta: false }, T0, IMG)).includes('todavía no abrió'), 'la Tienda cerrada: lo dice');
  env = envCon({ tienda: S });
  mv = await BB.vitrina(env, Q, T0, IMG);
  ok(env.pedidos[0][0] === 'tienda' && env.pedidos[0][1].quien === Q && /La vitrina de hoy|:t_lavitrinadehoy_/.test(V.textoV2(mv)), 'por el objeto: la Tienda de quien tocó (el título, en letras o en sus cuadraditos)');

  // ── 5. «Mi tarjeta» ───────────────────────────────────────────────────────────────────────────────────────────────
  const comps = [{ type: 12, items: [{ media: { url: 'https://x/dlx/servidor.webp' } }] }];
  r = await BB.tarjeta({ tarjeta: async () => comps }, Q);
  ok(r.components === comps && (r.flags & V.EFIMERO) && (r.flags & V.V2), 'con carta: la de /card, sólo para ti');
  r = await BB.tarjeta({ tarjeta: async () => null }, Q);
  ok(V.textoV2(r).includes('Todavía no tienes tarjeta') && V.piezas(r, 2).some((b) => V.sinOrigen(b.url) === V.URL_VINCULAR), 'sin carta: los dos pasos y el botón para vincularte');
  ok(V.textoV2(await BB.tarjeta({}, Q)).includes('prueba de nuevo'), 'sin el Worker: «prueba de nuevo»');

  // ── 5b. ⭐ «Ponle nota» (el menú de cada aviso de calificar) ───────────────────────────────────────────────────────────
  env = envCon({ calificar: (b) => ({ ok: true, nota: b.nota, drop: true }) });
  r = await BB.calificar(env, Q, '512', '4');
  t = V.textoV2(r);
  ok(env.pedidos[0][0] === 'calificar' && JSON.stringify(env.pedidos[0][1]) === JSON.stringify({ quien: Q, ev: '512', nota: 4 }),
    'califica por la MISMA ruta del objeto que la página (`/calificar`, con quién, el evento y la nota)');
  ok(t.includes('Le pusiste 4 de 5') && t.includes('★★★★☆') && t.includes('Te llevas un Drop') && V.piezas(r, 2).some((b) => b.custom_id === 'dd:mis')
    && (r.flags & V.EFIMERO), 'la primera vez: la nota, el Drop y «Abrir mis drops», sólo para ti');
  t = V.textoV2(BB.mensajeNota({ ok: true, nota: 2, drop: false }, 2));
  ok(t.includes('Le pusiste 2 de 5') && t.includes('Cambiaste tu nota'), 'si ya había puesto nota: la cambia, sin otro Drop');
  ok(V.textoV2(BB.mensajeNota({ error: 'cerrado' })).includes('ya cerró') && V.textoV2(BB.mensajeNota({ error: 'no_jugaste' })).includes('jugaron'),
    'el evento cerrado y quien no jugó: lo dice');
  env = envCon({});
  ok(V.textoV2(await BB.calificar(env, Q, '512', '9')).includes('ya no anda') && V.textoV2(await BB.calificar(env, Q, 'x', '3')).includes('ya no anda')
    && !env.pedidos.length, 'una nota o un evento que no son: ni se le pregunta al objeto');
  const iNota = { application_id: 'app', token: 'tok', member: { user: { id: Q } }, data: { custom_id: 'bzn:nota:512', values: ['5'], component_type: 3 } };
  let pen = null;
  BZ.botonWorker(iNota, envCon({ calificar: (b) => ({ ok: true, nota: b.nota, drop: true }) }), null, { pensando: (tr) => { pen = tr; return new Response('{}'); } });
  ok(pen && V.textoV2(await pen()).includes('Le pusiste 5 de 5'), 'por el Worker: el menú `bzn:nota:<evento>` llega a calificar()');

  // ── 6. el Worker ──────────────────────────────────────────────────────────────────────────────────────────────────
  const i = (id) => ({ application_id: 'app', token: 'tok', channel_id: '900000000000000001', member: { user: { id: Q } }, data: { custom_id: id } });
  let pensado = null;
  const resp = BZ.botonWorker(i('bzn:card'), envCon({}), null, { pensando: (tr) => { pensado = tr; return new Response('{"type":4}'); },
    tarjeta: async () => comps });
  ok(pensado && (await resp.json()).type === 4 && (await pensado()).components === comps, 'por buzon.botonWorker(): «un momento» primero y la carta después');
  const fetchReal = globalThis.fetch;
  const pedidos = [];
  globalThis.fetch = async (u, op) => { pedidos.push([String(u), op && op.method, op && op.body]); return new Response('{}'); };
  const espera = [];
  const r6 = BZ.botonWorker(i('bzn:drop'), envCon({ 'tienda-accion': abierto(1), 'pase-dia': abierto(0) }), { waitUntil: (p) => espera.push(p) });
  await Promise.all(espera);
  globalThis.fetch = fetchReal;
  ok((await r6.json()).type === 6 && pedidos.length === 1 && pedidos[0][0].endsWith('/webhooks/app/tok') && JSON.parse(pedidos[0][2]).flags & V.EFIMERO,
    'sin `pensando`: «ya va» y el drop por el webhook de la interacción, efímero');
  ok(!pedidos.some(([u]) => u.includes('users/@me')), 'nunca abre un DM');
}

// suelta
if (import.meta.url === 'file://' + process.argv[1].replace(/\\/g, '/') || import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'))) {
  let bien = 0, mal = 0;
  await probar((c, t, x) => { if (c) bien += 1; else { mal += 1; console.log('  🔴 ' + t + (x !== undefined ? '\n     ' + x : '')); } });
  console.log(`\n  buzon_prueba: ${bien} bien${mal ? `, 🔴 ${mal} mal` : ''}\n`);
  process.exit(mal ? 1 : 0);
}
