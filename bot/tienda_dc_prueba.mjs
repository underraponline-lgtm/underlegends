// 🛍️ La prueba de la Tienda en el canal de DRA (bot/tienda_dc.js, 28/11/2026): «La vitrina de hoy» y «Todo lo de la Tienda».
//
//   · con un catálogo de MUESTRA (el de verdad es privado y no vive en el repo): cada mensaje entra en los topes de Discord
//     (40 componentes, 4.000 letras, 10 por galería, 25 por menú, custom_id de 100), lo «pronto» no sale NUNCA, las marcas
//     (Premium, edición, sólo en la vitrina, Navidad, gratis, premio de colección, versiones) y los precios son los de la Tienda;
//   · las imágenes sólo si son de la versión del arte de hoy, y ninguna galería con una sola enorme arriba (`partes()`);
//   · un catálogo que crece no rompe el mensaje: se caen galerías, la lista queda (`entra()`);
//   · «Ver de cerca» (`bzn:pz`): la pieza, tu precio, si ya es tuya, la colección, y lo «pronto» no;
//   · el objeto con un Discord de mentira: apagada no hace nada, prendida publica los diez EN ORDEN, después sólo edita lo
//     que cambió (al día siguiente, la vitrina), un 404 se vuelve a mandar, un 429 frena y queda pendiente, cerrada no publica;
//   · el canal es el del cartel de la Tienda (datos/dra_hub.json), el módulo está en MODULOS y en tú, sin rayas largas.
//
//     node bot/tienda_dc_prueba.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as TDC from './tienda_dc.js';
import * as TI from './tienda.js';
import * as V from './vista.js';
import * as BB from './buzon_botones.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) bien += 1;
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 600) : '')); }
};
const texto = (m) => V.textoV2(m) + ' ' + V.piezas(m, 3).flatMap((s) => s.options.map((x) => x.label + ' ' + (x.description || ''))).join(' ')
  + ' ' + V.piezas(m, 12).flatMap((g) => g.items.map((x) => x.description || '')).join(' ');
// (las filas de cada pieza de la vitrina van adentro de su recuadro, debajo de ella: `botonesPieza()`)
const entra = (m) => { const r = V.medir(m, { filasAdentro: true }); return r.problemas.length ? r.problemas.join(', ') : ''; };

// ── el catálogo de muestra (nombres inventados) ─────────────────────────────────────────────────────────────────────
const AHORA = Date.UTC(2026, 10, 28, 19, 0);   // sábado 28/11/2026, 2 PM ET
const DIA = 86400000;
function muestra(o = {}) {
  const piezas = {
    A1: { c: 'aro', r: 0, n: 'Aro Uno' }, A2: { c: 'aro', r: 1, n: 'Aro Dos' }, A3: { c: 'aro', r: 3, n: 'Aro Premium', t: ['prem'] },
    A4: { c: 'aro', r: 5, n: 'Aro Numerado', t: ['num'] }, A5: { c: 'aro', r: 1, n: 'Bandera · Uno' },
    AV1: { c: 'aro', r: 5, n: 'Aro Numerado · Variante B', t: ['inc'], g: 'A4' },
    AP1: { c: 'aro', r: 1, n: 'Bandera · Dos', g: 'A5' }, AP2: { c: 'aro', r: 1, n: 'Bandera · Tres', g: 'A5' },
    A9: { c: 'aro', r: 2, n: 'Aro Que Rota', t: ['rot'] }, A8: { c: 'aro', r: 1, n: 'Aro Navidad', t: ['nav'] },
    D1: { c: 'deco', r: 1, n: 'Deco Muestra' }, D2: { c: 'deco', r: 1, n: 'Gorro Gratis', t: ['nav', 'gratis'] },
    N1: { c: 'nom', r: 0, n: 'Nombre Base' }, N2: { c: 'nom', r: 2, n: 'Nombre Flow' },
    C1: { c: 'carta', r: 2, n: 'Efecto Uno', carta: 'temporada' }, C2: { c: 'carta', r: 3, n: 'Efecto Comp', carta: 'competitivo' },
    C3: { c: 'carta', r: 1, n: 'Efecto Patria', carta: 'pais' }, C4: { c: 'carta', r: 2, n: 'Efecto Premio', carta: 'temporada', t: ['col'] },
    P1: { c: 'perfil', r: 1, n: 'Stickers Muestra' }, P2: { c: 'perfil', r: 2, n: 'SECRETO PRONTO', t: ['pronto'] },
    S1: { c: 'serv', r: 2, n: 'OTRO SECRETO', t: ['pronto'] },
    F1: { c: 'fp', r: 1, n: 'Fondo Portada' }, F2: { c: 'fv', r: 1, n: 'Fondo VS' }, F3: { c: 'fe', r: 2, n: 'Fondo Escenario' },
    F4: { c: 'fr', r: 0, n: 'Fondo Fila' },
  };
  return Object.assign({
    v: 1, abierta: true, temp: 't1', precios: [1500, 4000, 10000, 25000, 60000, 100000], piezas,
    vitrina: { ids: ['A1', 'A2', 'A9', 'D1', 'N2', 'F1', 'F3', 'C1'], hasta: AHORA + 30 * DIA, rota: 'dia' },
    colecciones: { J1: { n: 'Colección Muestra', piezas: ['F1', 'F2', 'F3'], premio: 'C4' }, J2: { n: 'Con Secreto', piezas: ['P1', 'P2'] } },
    ediciones: { A4: { venta: AHORA + 33 * DIA, cierra: AHORA + 34 * DIA, copias: 10, nombre: 'Cierre' } },
    gratis: { D2: { desde: AHORA - DIA, hasta: AHORA + 10 * DIA } },
    navidad: { desde: AHORA + 17 * DIA, hasta: AHORA + 34 * DIA },
    desc: { prem: 0.8, col: 0.75, col_prem: 0.7 }, regalos_semana: 3, regalo_dias: 14, deshacer_h: 24, baja_dias: 14,
  }, o);
}
const CAT0 = TI.catalogoValido(muestra());
ok(!CAT0.error, 'el catálogo de muestra es válido para la Tienda', JSON.stringify(CAT0));
const ARTE = 'arte1';
const IMG = {
  FRANJAS: { vitrina: 'https://x.r2.dev/paneles/v.png' }, CUADROS: { tapado: 'https://x.r2.dev/paneles/t.png' },
  PIEZAS: { v: ARTE, base: 'https://x.r2.dev/tienda/piezas/arte1/', ids: Object.keys(CAT0.piezas) },
};
const objeto = (cat = CAT0, extra = {}) => {
  const est = new Map([['tienda_cat', cat], ['tienda_arte_v', ARTE]].concat(Object.entries(extra)));
  return { est, leer: (k) => (est.has(k) ? JSON.parse(JSON.stringify(est.get(k))) : null), guardar: (k, v) => est.set(k, JSON.parse(JSON.stringify(v))),
    env: { DISCORD_TOKEN: 'x' } };
};
const hoy = TI.catalogo(objeto(), AHORA);

// ── 📚 los mensajes ─────────────────────────────────────────────────────────────────────────────────────────────────
// 🛍️ el canal publica SÓLO la vitrina (Dlx, 28/11/2026: «te pasaste… algunos items, no todos»); el catálogo entero se
// sigue armando con `todo` y se prueba igual
ok(TDC.mensajes(hoy, AHORA, ARTE, IMG).map((x) => x.k).join() === 'vitrina' && TDC.CLAVES.join() === 'vitrina',
  'el canal: sólo la vitrina de hoy (y lo que la completa), no el catálogo');
// 🔄 «completa con 2 del catálogo que roten» (Dlx, 28/11/2026): tapada, se completa hasta EN_CANAL con piezas que cambian cada día
{
  const im = TDC.imagenes(IMG, ARTE);
  const lt = TDC.mensajes(hoy, AHORA, ARTE, IMG, { tapar: true });
  const vistas = TDC.vistasVitrina(hoy, true);
  const ex = TDC.extrasDelDia(hoy, AHORA, im, TDC.EN_CANAL - vistas);
  ok(lt.map((x) => x.k).join() === 'vitrina' && vistas + ex.length <= TDC.EN_CANAL,
    'tapada: UN mensaje, con las que completan hasta ' + TDC.EN_CANAL + ' adentro (Dlx: «¿no puedes juntar todos los embeds?»)', ex.join());
  ok(ex.length > 0 && ex.every((id) => !hoy.vitrina.ids.includes(id) && !TI.vendible(hoy, id, AHORA) && !hoy.piezas[id].g
    && !(hoy.piezas[id].t || []).includes('prem') && im.hay(id)), 'las que completan: no están en la vitrina, se venden hoy, sin Premium, con imagen y no son versiones', ex.join());
  ok(TDC.extrasDelDia(hoy, AHORA + 3600000, im, 2).join() === TDC.extrasDelDia(hoy, AHORA, im, 2).join() || TDC.diaVitrina(AHORA) !== TDC.diaVitrina(AHORA + 3600000),
    'el mismo día, las mismas');
  let otro = false;
  for (let d = 1; d <= 6 && !otro; d++) otro = TDC.extrasDelDia(hoy, AHORA + d * DIA, im, 2).join() !== ex.join();
  ok(otro, 'y otro día, otras (rotan)');
  const me = lt.find((x) => x.k === 'vitrina').m;
  const vis = hoy.vitrina.ids.slice(Math.min(TDC.TAPADAS, hoy.vitrina.ids.length));
  ok(!entra(me) && vis.concat(ex).every((id) => V.piezas(me, 2).some((b) => b.custom_id === 'bzn:tm:' + id)),
    'las de la vitrina y las del catálogo, cada una con sus botones, dentro de los topes', entra(me));
  const g = V.piezas(me, 12);
  // 🖼️ cada una con SU imagen grande y sus botones debajo (Dlx, 28/11/2026: «que cada uno muestre la previa… y cada uno
  // tenga su botón así»): una galería de una por pieza, justo antes de su texto
  const comps = me.components[0].components;
  ok(vis.concat(ex).filter((id) => im.hay(id)).every((id) => {
    const i = comps.findIndex((c) => c.type === 12 && c.items.length === 1 && c.items[0].media.url === im.url(id));
    return i >= 0 && comps[i + 1].type === 10 && comps[i + 2].type === 1 && comps[i + 2].components.some((b) => b.custom_id === 'bzn:tm:' + id);
  }) && texto(me).includes('del catálogo, cambia cada día'), 'cada una: su imagen grande, su texto y sus botones, en ese orden; las que rotan, marcadas');
  ok(V.medir(me, { filasAdentro: true }).componentes <= 40, 'y las cinco entran en los 40 de Discord', V.medir(me, { filasAdentro: true }).componentes);
  const bs = V.piezas(me, 2).map((b) => b.custom_id || b.label);
  ok(['bzn:vit', 'bzn:drop', 'bzn:pts', 'bzn:card', 'bzn:perfil'].every((x) => bs.includes(x)),
    'abajo, lo tuyo: Mis ofertas, el drop, Mis Puntos de Tienda, Mis cartas y Mi perfil (Dlx, 28/11/2026)', bs.join());
  ok(!TDC.mensajes(hoy, AHORA, ARTE, IMG, { tapar: false }).some((x) => x.k === 'extra') || TDC.vistasVitrina(hoy, false) < TDC.EN_CANAL,
    'sin tapar, la vitrina ya trae 5 o más: no hace falta completar');
}
const lista = TDC.mensajes(hoy, AHORA, ARTE, IMG, { todo: true });
ok(lista.map((x) => x.k).join() === TDC.TODAS.join(), 'con `todo`, los diez de antes (la vitrina última)', lista.map((x) => x.k).join());
for (const { k, m } of lista) {
  ok(!entra(m), k + ': entra en los topes de Discord', entra(m));
  ok(!(m.flags & V.EFIMERO) && (m.flags & V.V2) && m.allowed_mentions && m.allowed_mentions.parse.length === 0, k + ': público, V2 y sin sonarle a nadie');
  ok(!/SECRETO/.test(texto(m)) && !JSON.stringify(m).includes('"P2"') && !JSON.stringify(m).includes('"S1"'), k + ': lo «pronto» no sale, ni su nombre ni su imagen');
  ok(!/—/.test(texto(m)), k + ': sin rayas largas');
  ok(!/\b(tenés|podés|querés|tocá|elegí|mirá|vos)\b/i.test(texto(m)), k + ': en tú, no en vos');
  const ids = V.piezas(m, 3).map((s) => s.custom_id);
  ok(ids.every((x) => x.startsWith('bzn:pz:') && x.length <= 100) && new Set(ids).size === ids.length, k + ': cada menú es `bzn:pz:…`, distinto');
  ok(V.piezas(m, 3).every((s) => s.options.length >= 1 && s.options.length <= 25 && s.options.every((x) => /^(c:)?[A-Z]{1,3}[0-9]{1,3}$/.test(x.value))),
    k + ': cada opción es una pieza o una colección');
}
const M = Object.fromEntries(lista.map((x) => [x.k, x.m]));
const tAro = texto(M.aro);
ok(tAro.includes('Aro Premium') && tAro.includes('20.000') && tAro.includes('Sólo Premium'), 'lo sólo-Premium, al precio Premium y marcado', tAro);
ok(tAro.includes('Edición de 10') && tAro.includes('sale el'), 'la edición, con cuántas copias y cuándo sale');
ok(tAro.includes('Sólo en la vitrina') && tAro.includes('Navidad'), 'lo que sólo pasa por la vitrina y lo de Navidad, marcados');
ok(tAro.includes('Versiones de Bandera') && tAro.includes('Uno · Dos · Tres') && tAro.includes('3 versiones'),
  'las versiones de una pieza: el grupo con su cabeza y sus nombres cortos', tAro);
ok(tAro.includes('Incluidas con Aro Numerado') && tAro.includes('Variante B'), 'las versiones incluidas, aparte');
ok(texto(M.deco).includes('Gratis'), 'lo gratis en su ventana dice Gratis');
ok(texto(M['carta-o']).includes('Carta Competitiva') && texto(M['carta-o']).includes('Carta de País') && !texto(M['carta-o']).includes('Carta de Servidor'),
  'las otras cartas, por carta (y sin sección vacía)');
ok(texto(M['carta-t']).includes('Premio de colección'), 'el premio de una colección dice que no se vende');
ok(texto(M.fondos).includes('Portada de tu perfil') && texto(M.fondos).includes('Tu fila del ranking') && !texto(M.fondos).includes('Tu ficha'),
  'los fondos, por lugar (sin lugares vacíos)');
ok(texto(M.col).includes('Colección Muestra') && !texto(M.col).includes('Con Secreto') && texto(M.col).includes('Premio'),
  'las colecciones: una con algo «pronto» no sale; la otra con su premio');
const jA = TI.precioColeccion(hoy, 'J1', new Set(), false).precio;
ok(texto(M.col).includes(TDC.miles(jA)), 'la colección junta, al precio que cobra la Tienda', jA);
ok(texto(M.indice).includes('100.000') && texto(M.indice).includes('Disco de Diamante') && texto(M.indice).includes('20 %'),
  'el índice: las rarezas con su precio y el descuento Premium');
// la vitrina
const tv = texto(M.vitrina);
ok(hoy.vitrina.ids.every((id) => tv.includes(hoy.piezas[id].n)), 'la vitrina de hoy, con las piezas de `vitrinaDelDia()`', tv);
ok(tv.includes('<t:' + Math.floor(TDC.cambiaVitrina(AHORA) / 1000) + ':R>'), 'cuándo cambia, con la hora de Discord (se pone sola en la de quien mira)');
ok(V.piezas(M.vitrina, 2).some((b) => b.custom_id === 'bzn:vit') && V.piezas(M.vitrina, 2).some((b) => b.custom_id === 'bzn:drop')
  && V.piezas(M.vitrina, 2).filter((b) => b.style === 5).every((b) => b.url.startsWith('https://underlegends.pages.dev/')),
'la vitrina: tus ofertas y el drop (los botones del buzón) y los links a la página');
const fila = M.vitrina.components[M.vitrina.components.length - 1].components;
ok(fila[fila.length - 1].style === 5, 'el link va último');
const gv = V.piezas(M.vitrina, 12);
ok(gv[0].items[0].media.url === IMG.FRANJAS.vitrina, 'la franja arriba');
// 🛒 cada pieza con sus botones (Dlx, 28/11/2026: «cada item debería tener su botón como comprar, más opciones, probarme»)
{
  const bs = V.piezas(M.vitrina, 2);
  const conBotones = hoy.vitrina.ids.filter((id) => bs.some((b) => b.custom_id === 'bzn:tm:' + id));
  ok(conBotones.length >= 4, 'la vitrina: al menos cuatro piezas con sus botones (las que entran en los 40 de Discord)', conBotones.join());
  ok(conBotones.every((id) => TI.vendible(hoy, id, AHORA) || bs.some((b) => b.custom_id === 'bzn:tc:' + id && b.label.includes(TDC.precioDe(hoy, id, AHORA).txt))),
    'Comprar, con su precio, en cada una que se vende');
  const pr = bs.filter((b) => b.label === 'Probarme');
  ok(pr.length && pr.every((b) => b.style === 5 && b.url.startsWith(TDC.URL_TIENDA + '?probar=')), 'Probarme: el probador de la página con la pieza puesta');
  ok(V.piezas(M.vitrina, 12).filter((g) => g.items.length === 1).length >= 4, 'cada pieza con su imagen grande');
  const resto = hoy.vitrina.ids.filter((id) => !conBotones.includes(id));
  ok(resto.every((id) => V.piezas(M.vitrina, 3).some((s) => s.options.some((x) => x.value === id))), 'las que no entran con botones, en el menú de siempre');
  const tap = TDC.vitrinaMsg(hoy, AHORA, TDC.imagenes(IMG, ARTE), IMG, true);
  const vistas = hoy.vitrina.ids.slice(Math.min(TDC.TAPADAS, hoy.vitrina.ids.length));
  ok(vistas.every((id) => V.piezas(tap, 2).some((b) => b.custom_id === 'bzn:tm:' + id)) && !entra(tap), 'tapada: todas las que se ven, con sus botones', entra(tap));
}
const tapada = TDC.vitrinaMsg(hoy, AHORA, TDC.imagenes(IMG, ARTE), IMG, true);
const n = Math.min(TDC.TAPADAS, hoy.vitrina.ids.length);
ok(hoy.vitrina.ids.slice(0, n).every((id) => !texto(tapada).includes(hoy.piezas[id].n)) && !texto(tapada).includes('Artículo 1')
  && texto(tapada).includes(n + ' tapadas en la página'), 'tapada: las primeras no se muestran (sólo cuántas son), como pidió Dlx');
// otro día, otra vitrina
const manana = TI.catalogo(objeto(), AHORA + DIA);
ok(manana.vitrina.ids.join() !== hoy.vitrina.ids.join() && TDC.firma(TDC.vitrinaMsg(manana, AHORA + DIA, TDC.imagenes(IMG, ARTE), IMG)) !== TDC.firma(M.vitrina),
  'al día siguiente la vitrina es otra, y su firma también');
ok(TDC.firma(TDC.grupoMsg(manana, TDC.GRUPOS[0], AHORA + DIA, TDC.imagenes(IMG, ARTE))) === TDC.firma(M.aro), 'y lo de siempre no cambia: no se edita');

// ── 🖼️ las imágenes ──────────────────────────────────────────────────────────────────────────────────────────────────
const sinArte = TDC.mensajes(hoy, AHORA, 'otra', IMG, { todo: true });
ok(sinArte.every(({ m }) => V.piezas(m, 12).every((g) => g.items.every((x) => !x.media.url.includes('/tienda/piezas/')))),
  'con otra versión del arte, ninguna imagen de pieza (nunca una rota)');
ok(sinArte.find((x) => x.k === 'aro') && texto(sinArte.find((x) => x.k === 'aro').m).includes('Aro Uno'), 'pero la lista sale igual');
for (let k = 1; k <= 60; k++) {
  const p = TDC.partes(k);
  ok(p.reduce((a, b) => a + b, 0) === k && p.every((x) => x >= 1 && x <= 10) && (k === 1 || p.every((x) => ![1, 7, 8, 10].includes(x))),
    'partes(' + k + '): suma, entra en una galería y no deja una enorme arriba', p.join());
}
// un catálogo enorme: se caen galerías y el mensaje entra
const grande = muestra();
for (let i = 1; i <= 120; i++) grande.piezas['FE' + i] = { c: 'fe', r: i % 5, n: 'Escenario ' + i };
const catG = TI.catalogoValido(grande);
const mG = TDC.grupoMsg(catG, TDC.GRUPOS.find((g) => g.k === 'fondos'), AHORA, TDC.imagenes({ PIEZAS: { v: ARTE, base: 'https://x/', ids: Object.keys(catG.piezas) } }, ARTE));
ok(!entra(mG) && texto(mG).includes('Escenario 120'), 'un grupo de 124 entra: menos galerías, la lista entera', entra(mG));
ok(V.piezas(mG, 3).length <= 4, 'y como mucho cuatro menús');
ok(V.medir(mG).imagenes <= 16, 'los fondos, con 16 imágenes como mucho (pesan: Discord da 413 con más)', V.medir(mG).imagenes);

// ── 🔍 «Ver de cerca» ─────────────────────────────────────────────────────────────────────────────────────────────────
const S = (yo = {}, o = {}) => Object.assign({ ok: true, abierta: true, cat: hoy, arte_v: ARTE, yo: Object.assign({ prem: false, inv: [], colecciones: {} }, yo) }, o);
let m = TDC.deCerca(S(), 'A2', AHORA, IMG);
ok((m.flags & V.EFIMERO) && !entra(m) && texto(m).includes('Aro Dos') && texto(m).includes('4.000') && texto(m).includes('Con Pase Premium: 3.200'),
  'una pieza de cerca: sólo para quien toca, su precio y el de Premium', texto(m));
ok(texto(TDC.deCerca(S({ prem: true }), 'A2', AHORA, IMG)).includes('Con tu Premium: **3.200**'), 'con Premium, su precio');
ok(texto(TDC.deCerca(S({ inv: [{ p: 'A2' }] }), 'A2', AHORA, IMG)).includes('Ya es tuya'), 'la que ya tienes lo dice');
ok(texto(TDC.deCerca(S(), 'A3', AHORA, IMG)).includes('sólo para el Pase Premium'), 'lo sólo-Premium, sin Premium, lo dice');
ok(texto(TDC.deCerca(S(), 'A1', AHORA, IMG)).includes('Hoy está en la vitrina') || !hoy.vitrina.ids.includes('A1'), 'la de la vitrina lo dice');
ok(texto(TDC.deCerca(S(), 'A4', AHORA, IMG)).includes('Todavía no sale'), 'la edición que todavía no sale lo dice');
ok(texto(TDC.deCerca(S(), 'P2', AHORA, IMG)).includes('ya no está') && !texto(TDC.deCerca(S(), 'P2', AHORA, IMG)).includes('SECRETO'), 'lo «pronto»: nada');
m = TDC.deCerca(S({ inv: [{ p: 'F1' }] }), 'c:J1', AHORA, IMG);
const r1 = TI.precioColeccion(hoy, 'J1', new Set(['F1']), false);
ok(texto(m).includes('Tienes 1 de 3') && texto(m).includes(TDC.miles(r1.precio)) && !entra(m), 'una colección: cuántas tienes y lo que te falta', texto(m));
ok(texto(TDC.deCerca(S(), 'c:J2', AHORA, IMG)).includes('ya no está'), 'una colección con algo «pronto»: nada');
ok(texto(TDC.deCerca({ ok: true, abierta: false }, 'A1', AHORA, IMG)).includes('todavía no abrió') && texto(TDC.deCerca({ error: 'red' }, 'A1')).includes('No pude'),
  'cerrada o el objeto caído: un aviso');
m = TDC.deCerca(S(), 'AP1', AHORA, IMG);
ok(texto(m).includes('Bandera · Dos') && texto(m).includes('Sus versiones'), 'una versión: ella grande y las otras de su grupo');

// el botón del buzón la contesta (`bzn:pz` en ACCIONES: bot/buzon.js se la pasa a buzon_botones.js)
{
  ok(BB.ACCIONES.includes('pz'), '`pz` está entre los botones que contesta bot/buzon_botones.js');
  const pedidos = [];
  const env = { KV: { get: async () => 'clave' }, AVISOS: { idFromName: () => 1, get: () => ({ fetch: async (u, op) => {
    pedidos.push([u, JSON.parse(op.body)]);
    return new Response(JSON.stringify(S()));
  } }) } };
  const r = await BB.trabajo('pz', { member: { user: { id: '400000000000000001' } }, data: { custom_id: 'bzn:pz:aro', values: ['A2'] } }, env, {}, AHORA);
  ok(pedidos.length === 1 && pedidos[0][0].endsWith('/tienda') && pedidos[0][1].quien === '400000000000000001' && pedidos[0][1].de === 'clave'
    && texto(r).includes('Aro Dos'), 'el menú pide lo de quien toca al objeto (como la vitrina) y contesta su pieza', JSON.stringify(pedidos));
  const r2 = await BB.trabajo('pz', { member: { user: { id: '400000000000000001' } }, data: { custom_id: 'bzn:pz:aro', values: ['<script>'] } }, env, {}, AHORA);
  ok(texto(r2).includes('ya no anda') && pedidos.length === 1, 'un valor raro no llega al objeto');
}

// 🛒 los botones de cada pieza: comprar en dos toques, la lista y ponérsela, por el objeto (la misma compra que la página)
{
  ok(['tc', 'tcs', 'tm', 'tl', 'tpn'].every((x) => BB.ACCIONES.includes(x)), 'comprar, confirmar, más opciones, la lista y ponérmela: botones del buzón');
  const pedidos = [];
  let accion = () => ({ ok: true, piezas: ['A2'], total: 4000, saldo: 6000, colecciones: [] });
  const env = { KV: { get: async (k) => (k === 'precios' ? JSON.stringify({ inicial: 5000, desde: '2026-09-22' }) : 'clave') },
    AVISOS: { idFromName: () => 1, get: () => ({ fetch: async (u, op) => {
      const d = JSON.parse(op.body);
      pedidos.push([u.replace('https://avisos/', ''), d]);
      return new Response(JSON.stringify(u.endsWith('/tienda-accion') ? accion(d) : S({ saldo: 10000 })));
    } }) } };
  const quien = { member: { user: { id: '400000000000000001' } } };
  let r = await BB.trabajo('tc', Object.assign({ data: { custom_id: 'bzn:tc:A2' } }, quien), env, {}, AHORA);
  ok(pedidos.length === 1 && pedidos[0][0] === 'tienda' && pedidos[0][1].inicial === 5000 && (r.flags & V.EFIMERO)
    && texto(r).includes('4.000') && texto(r).includes('10.000') && texto(r).includes('6.000') && V.piezas(r, 2).some((b) => b.custom_id === 'bzn:tcs:A2'),
  'Comprar (1.er toque): sólo a ti, tu precio, tu saldo antes y después y «Sí, comprar»; con la billetera de la temporada', texto(r));
  ok(!pedidos.some((x) => x[0] === 'tienda-accion'), 'el primer toque NO compra');
  r = await BB.trabajo('tcs', Object.assign({ data: { custom_id: 'bzn:tcs:A2' } }, quien), env, {}, AHORA);
  const c = pedidos.find((x) => x[0] === 'tienda-accion');
  ok(c && c[1].accion === 'comprar' && c[1].pieza === 'A2' && c[1].quien === '400000000000000001' && c[1].de === 'clave' && c[1].inicial === 5000
    && !('precio' in c[1]), 'Sí, comprar: la compra de la página (el objeto pone el precio)', JSON.stringify(c));
  ok(texto(r).includes('Ya es tuya') && texto(r).includes('6.000') && V.piezas(r, 2).some((b) => b.custom_id === 'bzn:tpn:A2'), 'comprada: lo dice, lo que te queda y «Ponérmela»', texto(r));
  accion = () => ({ error: 'saldo' });
  ok(texto(await BB.trabajo('tcs', Object.assign({ data: { custom_id: 'bzn:tcs:A2' } }, quien), env, {}, AHORA)).includes('No te alcanzan'), 'sin saldo: lo dice');
  ok(texto(BB.mensajeComprar(S({ saldo: 100 }), 'A2', AHORA, IMG)).includes('Te faltan **3.900**')
    && !V.piezas(BB.mensajeComprar(S({ saldo: 100 }), 'A2', AHORA, IMG), 2).some((b) => String(b.custom_id).startsWith('bzn:tcs')), 'no te alcanza: cuánto falta y sin «Sí, comprar»');
  ok(texto(BB.mensajeComprar(S({ inv: [{ p: 'A2' }] }), 'A2', AHORA, IMG)).includes('Ya es tuya'), 'la que ya tienes no se vuelve a comprar');
  ok(texto(BB.mensajeComprar(S(), 'A3', AHORA, IMG)).includes('Pase Premium'), 'lo sólo-Premium, sin Premium: no');
  ok(texto(BB.mensajeComprar(S(), 'A2', AHORA, IMG)).includes('Te sale') && !texto(BB.mensajeComprar(S(), 'A2', AHORA, IMG)).includes('Tu saldo: **0'),
    'sin billetera no se inventa un saldo de 0');
  ok(texto(BB.mensajeComprar(S(), 'P2', AHORA, IMG)).includes('ya no está'), 'lo «pronto» no se compra');
  const antes = pedidos.length;
  ok(texto(await BB.trabajo('tcs', Object.assign({ data: { custom_id: 'bzn:tcs:<x>' } }, quien), env, {}, AHORA)).includes('ya no anda') && pedidos.length === antes,
    'una pieza rara no llega al objeto');
  accion = () => ({ ok: true });
  r = await BB.trabajo('tl', Object.assign({ data: { custom_id: 'bzn:tl:A2:1' } }, quien), env, {}, AHORA);
  ok(pedidos[pedidos.length - 1][1].accion === 'deseo' && pedidos[pedidos.length - 1][1].si === true && texto(r).includes('En tu lista'), 'A mi lista: la guarda');
  r = await BB.trabajo('tpn', Object.assign({ data: { custom_id: 'bzn:tpn:A2' } }, quien), env, {}, AHORA);
  const pn = pedidos[pedidos.length - 1][1];
  ok(pn.accion === 'poner' && pn.ranura === TI.ranuraDe(hoy.piezas.A2) && pn.pieza === 'A2' && texto(r).includes('Te pusiste'), 'Ponérmela: en su lugar', JSON.stringify(pn));
  r = await BB.trabajo('tm', Object.assign({ data: { custom_id: 'bzn:tm:A2' } }, quien), env, {}, AHORA);
  const bs = V.piezas(r, 2);
  ok(texto(r).includes('Aro Dos') && bs.some((b) => b.custom_id === 'bzn:tc:A2') && bs.some((b) => b.label === 'Probarme') && bs.some((b) => b.custom_id === 'bzn:tl:A2:1')
    && bs.some((b) => b.label === 'Regalar' && V.sinOrigen(b.url) === TDC.urlVer('A2')) && !entra(r), 'Más opciones: la ficha con comprar, probarme, tu lista y regalar', bs.map((b) => b.label).join());
  // 💰 Mis Puntos de Tienda y 👤 Mi perfil (Dlx, 28/11/2026)
  r = await BB.trabajo('pts', Object.assign({ data: { custom_id: 'bzn:pts' } }, quien), env, {}, AHORA);
  ok((r.flags & V.EFIMERO) && texto(r).includes('10.000') && pedidos[pedidos.length - 1][1].inicial === 5000, 'Mis Puntos de Tienda: tu saldo, sólo a ti', texto(r));
  ok(texto(BB.mensajePuntos(S())).includes('No pude ver tu saldo'), 'sin billetera no se inventa un saldo');
  r = await BB.trabajo('perfil', Object.assign({ data: { custom_id: 'bzn:perfil' } }, quien), env, {}, AHORA);
  ok((r.flags & V.EFIMERO) && V.piezas(r, 2).some((b) => V.sinOrigen(b.url) === V.urlPerfilWeb('clave')), 'Mi perfil: el link a tu página', JSON.stringify(V.piezas(r, 2)));
  ok(V.piezas(BB.mensajePerfil(''), 2).some((b) => V.sinOrigen(b.url) === V.URL_VINCULAR), 'sin perfil: verifícate');
  ok(['pts', 'perfil', 'card'].every((x) => BB.ACCIONES.includes(x)), 'los tres botones de lo tuyo los contesta el buzón');
  const mia = TDC.deCerca(S({ inv: [{ p: 'A2' }] }), 'A2', AHORA, IMG);
  ok(V.piezas(mia, 2).some((b) => b.custom_id === 'bzn:tpn:A2') && !V.piezas(mia, 2).some((b) => b.custom_id === 'bzn:tc:A2'), 'la tuya: Ponérmela y no Comprar');
}

// ── 🔁 el objeto, con un Discord de mentira ──────────────────────────────────────────────────────────────────────────
{
  const llamadas = [];
  let respuesta = () => ({ status: 200, body: { id: String(1000 + llamadas.length) } });
  globalThis.fetch = async (u, op) => {
    llamadas.push([op.method, u.replace('https://discord.com/api/v10', ''), op.body ? JSON.parse(op.body) : null]);
    const r = respuesta(op.method, u);
    return new Response(JSON.stringify(r.body || {}), { status: r.status });
  };
  const o = objeto();
  let r = await TDC.vuelta(o, AHORA, IMG);
  ok(r.apagada && !llamadas.length, 'apagada: la vuelta no hace nada (ni un pedido)');
  r = await TDC.ruta(o, { accion: 'vista' }, AHORA, IMG);
  ok(r.ok && r.mensajes.length === 1 && !llamadas.length && r.mensajes.every((x) => x.medida && !x.medida.problemas.length), 'vista: la vitrina, sin publicar nada');
  r = await TDC.ruta(o, { accion: 'prender' }, AHORA, IMG);
  ok(r.ok && r.on && llamadas.length === 1 && llamadas.every((x) => x[0] === 'POST' && x[1] === '/channels/' + TDC.CANAL + '/messages'),
    'prender: publica la vitrina en el canal de la Tienda', JSON.stringify(llamadas.map((x) => x[0] + x[1])));
  ok(r.msgs.vitrina === '1001', 'publicada la vitrina', JSON.stringify(r.msgs));
  ok(llamadas.every((x) => x[2].flags === V.V2 && x[2].allowed_mentions.parse.length === 0), 'V2, sin menciones');
  const est = JSON.stringify(o.est.get(TDC.ESTADO));
  ok(!/Aro|Fondo|Efecto|Gorra/.test(est), 'el estado guarda claves, ids y firmas: ni un nombre de pieza', est);
  llamadas.length = 0;
  r = await TDC.vuelta(o, AHORA + 5 * 60000, IMG);
  ok(r.nada && !llamadas.length, 'cinco minutos después, el mismo día: nada');
  r = await TDC.vuelta(o, AHORA + 2 * 3600000, IMG);
  ok(r.ok && !llamadas.length && r.hechos.every((h) => h[1] === 'igual'), 'una hora después: mira todo y no edita nada (no cambió)', JSON.stringify(r));
  // al otro día: sólo la vitrina, editada
  const manana0 = Date.UTC(2026, 10, 29, 5, 2);
  r = await TDC.vuelta(o, manana0, IMG);
  ok(llamadas.length === 1 && llamadas[0][0] === 'PATCH' && llamadas[0][1].endsWith('/messages/' + o.est.get(TDC.ESTADO).msgs.vitrina),
    'cambió el día: se EDITA la vitrina, nada más', JSON.stringify(llamadas.map((x) => x[0] + x[1])));
  // borraron la vitrina: 404 → se manda otra
  llamadas.length = 0;
  respuesta = (met) => (met === 'PATCH' ? { status: 404, body: { code: 10008 } } : { status: 200, body: { id: '777' } });
  r = await TDC.vuelta(o, manana0 + DIA, IMG);
  ok(llamadas.map((x) => x[0]).join() === 'PATCH,POST' && o.est.get(TDC.ESTADO).msgs.vitrina === '777', 'la borraron: 404 y se manda otra', JSON.stringify(r));
  // Discord frena: 429 → queda pendiente y se reintenta en la próxima vuelta
  llamadas.length = 0;
  respuesta = () => ({ status: 429, body: {} });
  r = await TDC.vuelta(o, manana0 + 2 * DIA, IMG);
  ok(llamadas.length === 1 && o.est.get(TDC.ESTADO).pend, 'un 429 frena la vuelta y queda pendiente');
  respuesta = () => ({ status: 200, body: {} });
  llamadas.length = 0;
  r = await TDC.vuelta(o, manana0 + 2 * DIA + 5 * 60000, IMG);
  ok(llamadas.length === 1 && llamadas[0][0] === 'PATCH' && !o.est.get(TDC.ESTADO).pend, 'y la vuelta siguiente lo termina', JSON.stringify(r));
  // un catálogo nuevo (otra pieza en los aros): se edita ese grupo y el índice, a la hora
  llamadas.length = 0;
  const c2 = muestra(); c2.piezas.A7 = { c: 'aro', r: 2, n: 'Aro Nuevo' };
  o.est.set('tienda_cat', TI.catalogoValido(c2));
  r = await TDC.vuelta(o, manana0 + 2 * DIA + 2 * 3600000, IMG);
  const ed = r.hechos.filter((h) => h[1] === 'editado').map((h) => h[0]);
  ok(ed.every((k) => k === 'vitrina') && llamadas.every((x) => x[0] === 'PATCH'), 'un catálogo nuevo: a lo sumo se edita la vitrina (el canal ya no muestra el catálogo)', ed.join());
  // cerrada: no publica
  llamadas.length = 0;
  const o2 = objeto(TI.catalogoValido(muestra({ abierta: false })));
  r = await TDC.ruta(o2, { accion: 'prender' }, AHORA, IMG);
  ok(!llamadas.length && r.vuelta.cerrada, 'con la Tienda cerrada no se publica nada');
  r = await TDC.ruta(o, { accion: 'apagar' }, AHORA, IMG);
  ok(!r.on && (await TDC.vuelta(o, AHORA + 9 * DIA, IMG)).apagada, 'apagar: la vuelta vuelve a no hacer nada');
  ok((await TDC.ruta(o, { accion: 'ahora' }, AHORA, IMG)).error && (await TDC.ruta(o, { accion: 'prender', canal: 'x' }, AHORA, IMG)).error === 'canal',
    '«ahora» apagada y un canal raro: no');
}

// ── 🔌 dónde vive ────────────────────────────────────────────────────────────────────────────────────────────────────
const hub = JSON.parse(fs.readFileSync(path.join(AQUI, '..', 'datos', 'dra_hub.json'), 'utf-8'));
ok(((hub.paneles || {}).tienda || {}).canal === TDC.CANAL, 'el canal es el del cartel de la Tienda (datos/dra_hub.json)');
const desp = fs.readFileSync(path.join(AQUI, 'desplegar.py'), 'utf-8');
ok(/'tienda_dc\.js'/.test(desp), 'tienda_dc.js está en MODULOS (bot/desplegar.py)');
const av = fs.readFileSync(path.join(AQUI, 'avisos.js'), 'utf-8');
ok(av.includes("'/avisos/tienda-discord': 'POST'") && av.includes("ruta === '/avisos/tienda-discord'") && av.includes("'/tienda-dc-vuelta'"),
  'avisos.js: la ruta del ciclo (con su clave) y la vuelta del vigía');
const fuente = fs.readFileSync(path.join(AQUI, 'tienda_dc.js'), 'utf-8');
ok(!/catalogo\.json|privado\//.test(fuente.replace(/\/\/.*$/gm, '')), 'el módulo no lee el catálogo privado: lo tiene el objeto');

// 📦 el 413 de Discord (28/11/2026, los fondos: «Request entity too large» con 40 imágenes): se repite con menos galerías
{
  const m = { flags: V.V2, components: [V.caja(1, [V.galeria('https://x/f.png'), V.T('a'), V.galeria('https://x/1.png'), V.galeria('https://x/2.png'), V.galeria('https://x/3.png')])] };
  const g = (x) => V.piezas(x, 12).length;
  ok(g(TDC.achicar(m)) === 3 && g(m) === 4 && TDC.achicar(TDC.achicar(TDC.achicar(m))).components[0].components[0].type === 12
    && TDC.achicar(TDC.achicar(TDC.achicar(TDC.achicar(m)))) === null, 'achicar: saca la última galería, nunca la franja de arriba, y sin más da null');
  const vistos = [];
  globalThis.fetch = async (u, op) => {
    const b = JSON.parse(op.body);
    vistos.push(g(b));
    return g(b) > 2 ? new Response('{}', { status: 413 }) : new Response(JSON.stringify({ id: '777' }), { status: 200 });
  };
  const st = { canal: TDC.CANAL, msgs: {}, firmas: {} };
  const r = await TDC.aplicar({ env: { DISCORD_TOKEN: 'x' } }, st, [{ k: 'fondos', m }]);
  ok(vistos.join() === '4,3,2' && st.msgs.fondos === '777' && st.firmas.fondos === TDC.firma(m) && r.hechos[0][1] === 'nuevo',
    '413: se manda otra vez con una galería menos hasta que entra, y queda la firma del mensaje entero', vistos.join());
}

console.log(`\n${fallas ? '🔴' : '✅'} tienda_dc: ${bien} bien, ${fallas} mal`);
process.exit(fallas ? 1 : 0);
