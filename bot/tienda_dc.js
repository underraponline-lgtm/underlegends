// 🛍️ LA TIENDA EN EL CANAL DE DRA (28/11/2026). Dlx: «en tienda pon las cosas que van rotando, o sea pon todo lo que hemos
// hecho hasta ahora». Hasta hoy el canal 🛍️˚┊tienda tenía sólo el cartel (`bot/paneles_dra.py`) con un botón que mostraba
// cuatro piezas a quien tocaba. Ahora el canal MUESTRA la Tienda:
//
//   1. «Todo lo de la Tienda» (`indice`): cuántas hay de cada cosa, las rarezas con su precio y qué quiere decir cada marca.
//   2. Un mensaje por grupo: aros, decoraciones, nombres, los efectos de la carta de Temporada, los de las otras tres
//      cartas, tu perfil, los fondos por lugar y las colecciones. Cada uno con las imágenes de sus piezas (galerías de V2),
//      su nombre, su rareza, su precio y sus marcas (sólo Premium, edición, sólo en la vitrina, Navidad, premio de
//      colección), y un menú «Ver de cerca» que le contesta sólo a quien toca (`bzn:pz`, bot/buzon_botones.js).
//   3. «La vitrina de hoy» (`vitrina`), ÚLTIMO, que es lo primero que se ve al entrar al canal: las piezas de hoy
//      (`vitrinaDelDia()` de bot/tienda.js) con su imagen y su precio, y los botones que actúan acá: ver una de cerca, tus
//      ofertas de hoy (`bzn:vit`) y el drop diario (`bzn:drop`); comprar es de la página (el link va último).
//
// 🔒 EL CATÁLOGO ES PRIVADO HASTA QUE SE VE EN LA TIENDA, Y NO PASA POR EL REPO. Todo esto corre en el objeto, con el
// catálogo que cargó `bot/tienda_subir.py` (`catalogo()` de bot/tienda.js): acá no hay ni un nombre ni un precio. Lo
// «pronto» (lo que se ve en la página y todavía no se vende) NUNCA sale en Discord. Las imágenes son las que dibujó
// `bot/buzon_img.py --publicar` en R2 (`PIEZAS` de bot/buzon_img.js), y sólo si son de la versión del arte de hoy: una
// pieza sin la suya sale en la lista y no en la galería (sin dato no hay pieza: nunca una imagen rota).
//
// ⚠️ SE EDITA, NUNCA SE MANDA OTRO ([[avisar una vez y editar]]). Un mensaje por clave, anotado en el estado del objeto
// (`tienda_dc`): si su firma cambió se edita; si lo borraron (404) se manda otro. La vitrina cambia a la medianoche del
// este (`diaVitrina`, la de bot/tienda.js) y el vigía pasa cada 5 minutos (`vuelta()`): cambia el día → se mira todo; si
// no, una vez por hora (un catálogo nuevo). Lo de siempre casi nunca cambia, así que casi nunca se edita.
//
// ⚠️ APAGADO HASTA QUE DLX DIGA: `on` del estado. Se prende con `python bot/tienda_discord.py --prender` (la clave del
// ciclo), que publica la vitrina (desde la noche del 28/11/2026, sólo ella: ver `mensajes()`). Apagado, el vigía no hace nada (lee una fila y se va).
//
// ⚠️ Puras salvo `vuelta()` y `ruta()` (que leen y escriben el estado y hablan con Discord).
import * as V from './vista.js';
import * as BV from './buzon_vista.js';
import * as IMG from './buzon_img.js';
import * as D from './deco.js';
import * as DR from './dragon.js';
import * as TI from './tienda.js';

//: 🛍️˚┊tienda de DRA (`paneles.tienda.canal` de datos/dra_hub.json: lo mira bot/tienda_dc_prueba.mjs)
export const CANAL = '1574674398269669387';
const G = D.DRA;
export const ESTADO = 'tienda_dc';
export const HUB = 'https://underlegends.pages.dev';
export const URL_TIENDA = HUB + '/freestyle-rap/tienda';
// 🎒 directo a «De la Tienda» del Inventario (02/12/2026): ahí está todo lo comprado, no sólo los efectos de carta
//: ✏️ la ficha del cambio de AKA en la página (`#/tienda/aka`, web/src/tienda3.jsx)
export const URL_AKA = URL_TIENDA + '/aka';
export const URL_INVENTARIO = HUB + '/freestyle-rap/inventario/tienda';
//: cuántos pedidos a Discord por vuelta como mucho (la vuelta va en su propio pedido al objeto: ver `vigilar()` de avisos.js)
export const POR_VUELTA = 10;
//: cada cuánto se mira todo aunque no cambie el día (un catálogo nuevo)
export const CADA = 3600000;
//: las letras de un mensaje, con aire debajo del tope de Discord (4.000)
export const LETRAS = 3800;
//: las primeras piezas de la vitrina llegan tapadas por un regalo en la página (`REGALOS_MAX` de bot/tienda.js)
export const TAPADAS = TI.REGALOS_MAX;

//: las rarezas: su emoji (el punto de la lista) y su nombre. El color es el de `RAREZA_COLOR` (buzon_vista.js)
export const RZ_EMOJI = ['⚪', '🟢', '🟣', '🔴', '🟡', '💎'];
const RZ = (r) => RZ_EMOJI[r] + ' ' + BV.RAREZAS[r];
//: las marcas, como se explican en el índice
export const MARCA = {
  prem: ['👑', 'Sólo con Pase Premium'],
  num: ['🔢', 'Edición numerada: pocas copias, una por persona'],
  rot: ['🔄', 'Sólo en la vitrina: sale algunos días'],
  nav: ['🎄', 'De Navidad: se vende en su fecha'],
  gratis: ['🎁', 'Gratis por unos días'],
  col: ['🏅', 'Premio de una colección: no se vende'],
  hasta: ['⏳', 'Se vende hasta una fecha y no vuelve'],
  inc: ['✨', 'Versiones incluidas gratis con su pieza'],
};
//: los lugares de los fondos (los de la Tienda: `LUGARES_F` de web/src/tienda3.jsx)
export const FONDOS = [['fp', 'Portada de tu perfil'], ['fv', 'Tu VS del Inicio'], ['fe', 'El escenario de tu carta'],
  ['fd', 'Tu VS en Discord'], ['ff', 'Tu ficha'], ['fr', 'Tu fila del ranking']];
const CARTAS = [['competitivo', 'Carta Competitiva'], ['servidor', 'Carta de Servidor'], ['pais', 'Carta de País']];
//: dónde va cada cosa, para la ficha de una pieza
const LUGAR = { aro: 'Aro', deco: 'Decoración', nom: 'Nombre', perfil: 'Perfil', serv: 'Nombre' };
const lugarDe = (p) => (p.c === 'carta' ? 'Efecto · ' + ({ temporada: 'Carta de Temporada' }[p.carta || 'temporada']
  || (CARTAS.find((x) => x[0] === p.carta) || [0, 'Carta'])[1]) : FONDOS.some((x) => x[0] === p.c)
  ? 'Fondo · ' + FONDOS.find((x) => x[0] === p.c)[1] : LUGAR[p.c] || '');

/**
 * Los grupos de «todo», en el orden del canal. `es(p)`: si la pieza va acá; `secciones(cat, ids)`: cómo se parte adentro
 * (`[[título, ids]]`; sin título, una sola). Los fondos se parten por lugar y las otras cartas por carta.
 */
export const GRUPOS = [
  { k: 'aro', t: 'Aros', emoji: '💍', que: 'Van alrededor de tu cara en toda la página.', es: (p) => p.c === 'aro' },
  { k: 'deco', t: 'Decoraciones', emoji: '🎩', que: 'Van sobre tu foto: gorras, coronas, alas y más.', es: (p) => p.c === 'deco' },
  { k: 'nom', t: 'Nombres', emoji: '✍️', que: 'Cambian cómo se ve tu nombre en la página.', es: (p) => p.c === 'nom' || p.c === 'serv' },
  { k: 'carta-t', t: 'Efectos de tu carta de Temporada', emoji: '🃏', que: 'Se ven en tu carta de Temporada, también en `/card`.',
    es: (p) => p.c === 'carta' && (p.carta || 'temporada') === 'temporada' },
  { k: 'carta-o', t: 'Efectos de las otras cartas', emoji: '🃏', que: 'Cada efecto es de una sola carta: la Competitiva, la de Servidor o la de País.',
    es: (p) => p.c === 'carta' && (p.carta || 'temporada') !== 'temporada',
    secciones: (cat, ids) => CARTAS.map(([c, t]) => [t, ids.filter((id) => cat.piezas[id].carta === c)]) },
  { k: 'perfil', t: 'Tu perfil', emoji: '🪧', que: 'Stickers y entradas para tu perfil.', es: (p) => p.c === 'perfil' },
  // 🖼️ `imagenes`: los fondos son las imágenes más pesadas y Discord tiene un tope de PESO además del de 40 (28/11/2026:
  // 40 dieron 413, después 30 pasó y después hizo falta bajar a 17): con 16 entran siempre; el resto, en la lista y el menú
  { k: 'fondos', t: 'Fondos', emoji: '🖼️', que: 'Un fondo para cada lugar donde sales.', imagenes: 16, es: (p) => FONDOS.some((x) => x[0] === p.c),
    secciones: (cat, ids) => FONDOS.map(([c, t]) => [t, ids.filter((id) => cat.piezas[id].c === c)]) },
];
//: las claves de los mensajes, en el orden en que se publican (la vitrina, última: es lo que se ve al entrar)
// (desde la noche del 28/11/2026, sólo la vitrina: ver `mensajes()`. `TODAS`, las de cuando se publicaba el catálogo entero)
export const TODAS = ['indice'].concat(GRUPOS.map((g) => g.k), ['col', 'vitrina']);
export const CLAVES = ['vitrina'];

// ── 🔢 lo chico ──────────────────────────────────────────────────────────────────────────────────────────────────────
export const miles = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const PARTES = (t) => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', day: '2-digit',
  month: '2-digit' }).formatToParts(new Date(t)).map((p) => [p.type, p.value]));
/** «31/12», en hora del este */
export const fecha = (t) => { const p = PARTES(t); return p.day + '/' + p.month; };
/** El día de la vitrina, como lo cuenta bot/tienda.js (`diaVitrina`): cambia a las 05:00 UTC */
export const diaVitrina = (t) => new Date(t - 5 * 3600000).toISOString().slice(0, 10);
/** Cuándo cambia la vitrina que se ve en `t` (las 05:00 UTC que siguen: medianoche del este en invierno) */
export function cambiaVitrina(t) {
  const d = new Date(diaVitrina(t) + 'T05:00:00Z').getTime();
  return d + 24 * 3600000;
}
/** La firma de un mensaje (FNV-1a de 32 bits): si cambia, se edita */
export function firma(x) {
  const s = JSON.stringify(x);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
const trozos = (xs, max = 10) => {
  const k = Math.ceil(xs.length / max);
  if (!k) return [];
  const n = Math.ceil(xs.length / k);
  const out = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
};

// ── 🛍️ las piezas ────────────────────────────────────────────────────────────────────────────────────────────────────
/** ¿Se puede mostrar en Discord? Lo «pronto» NUNCA; tampoco lo que no está en el catálogo */
export const visible = (cat, id) => !!(cat && cat.piezas && cat.piezas[id] && !(cat.piezas[id].t || []).includes('pronto'));
/** Las imágenes que hay en R2: `{url(id)}` sólo si `PIEZAS.v` es la versión del arte de hoy (`arteV`) */
export function imagenes(img, arteV) {
  const P = (img && img.PIEZAS) || {};
  const hay = P.v && arteV && P.v === arteV && P.base ? new Set(P.ids || []) : new Set();
  return { hay: (id) => hay.has(id), url: (id) => (hay.has(id) ? P.base + encodeURIComponent(id) + '.png' : '') };
}
/** Las cabezas de unas piezas (lo que no es versión de otra), de la rareza más baja a la más alta */
export function cabezas(cat, ids) {
  const orden = Object.keys(cat.piezas);
  return ids.filter((id) => !cat.piezas[id].g)
    .sort((a, b) => cat.piezas[a].r - cat.piezas[b].r || orden.indexOf(a) - orden.indexOf(b));
}
/** Las versiones visibles de una pieza (`g`) */
export const versiones = (cat, id) => Object.keys(cat.piezas).filter((x) => cat.piezas[x].g === id && visible(cat, x));

/** Lo que cuesta una pieza para cualquiera, como la etiqueta de la Tienda: con su ventana gratis, y lo sólo-Premium al
 *  precio Premium (sólo lo compra un Premium). `{n, gratis, txt}` */
export function precioDe(cat, id, ahora) {
  const p = cat.piezas[id];
  const g = (cat.gratis || {})[id];
  if (g && ahora >= g.desde && ahora < g.hasta) return { n: 0, gratis: true, txt: 'Gratis' };
  const base = (cat.precios || [])[p.r] || 0;
  const n = (p.t || []).includes('prem') ? Math.round(base * ((cat.desc || {}).prem || 1)) : base;
  return { n, gratis: false, txt: miles(n) };
}
/** Las marcas de una pieza, cortas, con su fecha cuando la tienen (`[emoji, texto]`) */
export function marcas(cat, id, ahora) {
  const p = cat.piezas[id], t = p.t || [], out = [];
  if (t.includes('prem')) out.push([MARCA.prem[0], 'Sólo Premium']);
  if (t.includes('num')) {
    const e = (cat.ediciones || {})[id] || {};
    const cop = e.copias ? 'Edición de ' + e.copias : 'Edición numerada';
    out.push([MARCA.num[0], cop + (e.venta && ahora < e.venta ? ' · sale el ' + fecha(e.venta)
      : e.cierra && ahora >= e.cierra ? ' · cerrada' : e.cierra ? ' · hasta el ' + fecha(e.cierra) : '')]);
  }
  if (t.includes('rot')) out.push([MARCA.rot[0], 'Sólo en la vitrina']);
  if (t.includes('nav')) out.push([MARCA.nav[0], cat.navidad ? 'Navidad · del ' + fecha(cat.navidad.desde) + ' al ' + fecha(cat.navidad.hasta - 1) : 'Navidad']);
  const g = (cat.gratis || {})[id];
  if (g && ahora < g.hasta) out.push([MARCA.gratis[0], 'Gratis del ' + fecha(g.desde) + ' al ' + fecha(g.hasta - 1)]);
  if (t.includes('col')) out.push([MARCA.col[0], 'Premio de colección']);
  if (p.hasta) out.push([MARCA.hasta[0], ahora < p.hasta ? 'Hasta el ' + fecha(p.hasta) : 'Ya no se vende']);
  return out;
}
/** Una pieza en la lista: `🟣 **<nombre>** · <rareza> · <precio> · <marcas>` */
export function linea(cat, id, ahora, o = {}) {
  const p = cat.piezas[id];
  const pr = precioDe(cat, id, ahora);
  const ms = marcas(cat, id, ahora);
  const vs = o.versiones ? versiones(cat, id) : [];
  const inc = vs.filter((x) => cat.piezas[x].t.includes('inc')).length;
  const otras = vs.length - inc;
  return RZ_EMOJI[p.r] + ' **' + p.n + '** · ' + BV.RAREZAS[p.r] + ' · ' + (pr.gratis ? '**Gratis**' : pr.txt)
    + ms.map((m) => ' · ' + m[0] + ' ' + m[1]).join('')
    + (otras ? ' · ' + (otras + 1) + ' versiones' : '') + (inc ? ' · ✨ ' + inc + (inc === 1 ? ' versión incluida' : ' versiones incluidas') : '');
}
const lineaCorta = (cat, id, ahora) => {
  const p = cat.piezas[id], pr = precioDe(cat, id, ahora);
  return RZ_EMOJI[p.r] + ' **' + p.n + '** · ' + (pr.gratis ? 'Gratis' : pr.txt) + marcas(cat, id, ahora).map((m) => ' ' + m[0]).join('');
};
/** La descripción de una imagen (la lee Discord al tocarla y los lectores de pantalla) */
const desc = (cat, id, ahora) => {
  const p = cat.piezas[id], pr = precioDe(cat, id, ahora);
  return (p.n + ' · ' + BV.RAREZAS[p.r] + ' · ' + (pr.gratis ? 'Gratis' : pr.txt + ' Puntos de Tienda')).slice(0, 200);
};
/**
 * 📐 De a cuántas imágenes va cada galería. Discord arma la grilla según cuántas trae: 9 es 3×3 y 6 es 3×2, pero 10 y 7
 * ponen UNA enorme arriba y 8 dos (medido en la maqueta del 28/11/2026: los aros de País eran una bandera gigante y nueve
 * chicas). Así que se parte en 9 mientras sobren más de 12, y el resto en grupos que no dejan una sola arriba
 */
const RESTO = { 7: [4, 3], 8: [5, 3], 10: [6, 4], 11: [6, 5], 12: [6, 6] };
export function partes(n) {
  const out = [];
  let r = n;
  while (r > 12) { out.push(9); r -= 9; }
  if (r) out.push(...(RESTO[r] || [r]));
  return out;
}
/** Galerías con las piezas que tienen imagen (ver `partes()`) */
function galerias(cat, ids, im, ahora) {
  const con = ids.filter((id) => im.hay(id));
  const out = [];
  let i = 0;
  for (const n of partes(con.length)) {
    out.push(V.galeria(...con.slice(i, i + n).map((id) => ({ media: { url: im.url(id) }, description: desc(cat, id, ahora) }))));
    i += n;
  }
  return out;
}
/** El menú «Ver de cerca»: hasta 25 opciones cada uno (`bzn:pz:<clave><n>`). `ops`: `[[valor, etiqueta, descripción, emoji]]` */
export function menus(clave, ops, placeholder) {
  return trozos(ops, 25).slice(0, 4).map((xs, i, todos) => ({ type: 1, components: [{ type: 3, custom_id: 'bzn:pz:' + clave + (todos.length > 1 ? i + 1 : ''),
    placeholder: (placeholder + (todos.length > 1 ? ' (' + (i + 1) + ' de ' + todos.length + ')' : '')).slice(0, 150), min_values: 1, max_values: 1,
    options: xs.map(([value, label, description, emoji]) => Object.assign({ label: String(label).slice(0, 100), value: String(value) },
      description ? { description: String(description).slice(0, 100) } : {}, emoji ? { emoji: { name: emoji } } : {})) }] }));
}
const opcion = (cat, id, ahora) => {
  const p = cat.piezas[id], pr = precioDe(cat, id, ahora);
  return [id, p.n, BV.RAREZAS[p.r] + ' · ' + (pr.gratis ? 'Gratis' : pr.txt + ' PdT') + (marcas(cat, id, ahora)[0] ? ' · ' + marcas(cat, id, ahora)[0][1] : ''), RZ_EMOJI[p.r]];
};
const enlaces = () => [V.enlace('Abrir la Tienda', URL_TIENDA, '🛍️'), V.enlace('Mi inventario', URL_INVENTARIO, '🎒')];

// ── 🛒 LOS TRES BOTONES DE CADA PIEZA (28/11/2026). Dlx: «cada item debería tener su botón como comprar, más opciones,
// probarme». Comprar y Más opciones los contesta bot/buzon_botones.js (`bzn:tc` → confirmar `bzn:tcs`; `bzn:tm`, la ficha
// de cerca con la lista y regalar), con la MISMA compra que la página (`tiendaAccion` de bot/tienda.js): el precio, el saldo
// y las reglas las pone el objeto, nunca el mensaje. Probarme es un link: el probador de la página con la pieza puesta
// (`?probar=<id>`, web/src/tienda3.jsx), porque un Worker no puede dibujarte con la pieza
/** El probador de la página con la pieza puesta; `?ver=` abre su ficha (regalar, la lista) */
export const urlProbar = (id) => URL_TIENDA + '?probar=' + encodeURIComponent(id);
export const urlVer = (id) => URL_TIENDA + '?ver=' + encodeURIComponent(id);
//: lo que se prueba en el escenario de la página (`seProbar` de web/src/tienda3.jsx): lo de tu perfil no
export const SE_PRUEBA = (p) => !!p && (['aro', 'deco', 'nom', 'carta'].includes(p.c) || FONDOS.some((x) => x[0] === p.c));
/**
 * Comprar · Más opciones · Probarme, de una pieza. Lo que no se vende hoy (un premio, una incluida, fuera de fecha) no
 * ofrece Comprar: el objeto lo diría igual, pero un botón que siempre contesta «no» es peor que no tenerlo.
 * `o.mas`: false sin «Más opciones» (adentro de la ficha, que ya es eso).
 */
export function botonesPieza(cat, id, ahora, o = {}) {
  const p = cat.piezas[id];
  if (!p) return [];
  const pr = precioDe(cat, id, ahora);
  const no = TI.vendible(cat, id, ahora);
  return [
    // ✏️ el cambio de AKA se pide con el nombre nuevo, en la página (02/12/2026): acá no hay dónde escribirlo
    no ? null : p.c === 'serv' ? V.enlace('Cambiar mi AKA · ' + pr.txt, URL_AKA, '✏️')
      : V.boton(pr.gratis ? 'Reclamar gratis' : 'Comprar · ' + pr.txt, 'bzn:tc:' + id, 3, { emoji: { name: '🛒' } }),
    o.mas === false ? null : V.boton('Más opciones', 'bzn:tm:' + id, 2, { emoji: { name: '➕' } }),
    SE_PRUEBA(p) ? V.enlace('Probarme', urlProbar(id), '👕') : null,
  ].filter(Boolean);
}
/** El mensaje público (no efímero, sin menciones): un recuadro y sus filas */
/**
 * El mensaje público (no efímero, sin menciones): un recuadro y sus filas. 📏 Si no entra en los 40 componentes de Discord
 * (un catálogo que crece), se caen las galerías de atrás para adelante: la lista de texto queda entera (`entra()`)
 */
const publico = (color, dentro, filas, max) => entra(V.mensaje({ color, dentro, filas, sinVincular: true }), max);
export function entra(m, max = V.TOPES.imagenes) {
  const caja = (m.components || []).find((c) => c.type === 17);
  // (y las imágenes: Discord no deja más de 40 por mensaje, sumando galerías y miniaturas)
  const pasa = (x) => { const r = V.medir(x, { filasAdentro: true }); return r.componentes > V.TOPES.componentes || r.imagenes > Math.min(max, V.TOPES.imagenes); };
  while (caja && pasa(m)) {
    const i = caja.components.map((c) => c.type).lastIndexOf(12);
    if (i <= 0) break;
    caja.components.splice(i, 1);
  }
  return m;
}

// ── 📚 «todo»: el índice, un mensaje por grupo y las colecciones ───────────────────────────────────────────────────────
/** Las piezas visibles de un grupo, en el orden del catálogo */
export const delGrupo = (cat, g) => Object.keys(cat.piezas).filter((id) => visible(cat, id) && g.es(cat.piezas[id]));

/** El mensaje de un grupo, o `null` si no tiene nada que mostrar (sin dato no hay pieza). */
export function grupoMsg(cat, g, ahora, im) {
  const ids = delGrupo(cat, g);
  if (!ids.length) return null;
  const secs = (g.secciones ? g.secciones(cat, ids) : [['', ids]]).filter((s) => s[1].length);
  const armar = (corto) => {
    const dentro = [V.T(D.titulo(g.t, { g: G, emoji: g.emoji }) + '\n' + g.que + '\n-# ' + cuenta(cat, ids))];
    for (const [t, xs] of secs) {
      const cs = cabezas(cat, xs);
      if (t) dentro.push(V.sep(), V.T('### ' + t));
      dentro.push(...galerias(cat, cs, im, ahora));
      dentro.push(V.T(cs.map((id) => '> ' + (corto ? lineaCorta(cat, id, ahora) : linea(cat, id, ahora, { versiones: true }))).join('\n')));
      // las versiones de cada pieza (las banderas de cada país, los colores de cada socio, las incluidas), con sus imágenes
      for (const id of cs) {
        const vs0 = versiones(cat, id);
        if (!vs0.length) continue;
        const inc = vs0.every((x) => cat.piezas[x].t.includes('inc'));
        // las que se venden cada una (una bandera por país) van con la cabeza: son 21 países, no 20; las incluidas, solas
        const vs = inc ? vs0 : [id].concat(vs0);
        const rs = [...new Set(vs.map((x) => cat.piezas[x].r))];
        // la cabeza de un grupo de versiones se llama «<grupo> · <la suya>»: el grupo es lo de antes del « · »
        dentro.push(V.T('**' + (inc ? '✨ Incluidas con ' + cat.piezas[id].n : 'Versiones de ' + cat.piezas[id].n.split(' · ')[0]) + '** · ' + vs.length
          + (inc ? ' gratis con la pieza' : rs.length === 1 ? ' · cada una ' + RZ(rs[0]) + ' · ' + precioDe(cat, vs[0], ahora).txt : '')
          + '\n-# ' + vs.map((x) => cat.piezas[x].n.replace(cat.piezas[id].n.split(' · ')[0] + ' · ', '')).join(' · ')));
        dentro.push(...galerias(cat, vs, im, ahora));
      }
    }
    const usadas = new Set(ids.flatMap((id) => marcas(cat, id, ahora).map((m) => m[0])));
    if (corto && usadas.size) dentro.push(V.T('-# ' + Object.values(MARCA).filter((m) => usadas.has(m[0])).map((m) => m[0] + ' ' + m[1]).join(' · ')));
    const ops = cabezas(cat, ids).map((id) => opcion(cat, id, ahora));
    return publico(V.COLOR.verde, dentro, menus(g.k, ops, '🔍 Ver de cerca: ' + g.t.toLowerCase()).concat([enlaces()]), g.imagenes);
  };
  let m = armar(false);
  if (V.medir(m).letras > LETRAS) m = armar(true);
  return m;
}
/** «57 piezas · 16 modelos y sus versiones» */
function cuenta(cat, ids) {
  const cs = cabezas(cat, ids);
  return ids.length + (ids.length === 1 ? ' pieza' : ' piezas') + (cs.length !== ids.length ? ' · ' + cs.length + ' modelos y sus versiones' : '');
}

/** Las colecciones: cada una con sus piezas, cuánto sale completa y su premio. `null` si no hay */
export function coleccionesMsg(cat, ahora, im) {
  const cols = Object.entries(cat.colecciones || {}).filter(([, j]) => j.piezas.every((x) => visible(cat, x)));
  if (!cols.length) return null;
  const pct = (f) => Math.round((1 - (Number(f) || 1)) * 100);
  const dc = cat.desc || {};
  const dentro = [V.T(D.titulo('Colecciones', { g: G, emoji: '🧩' }) + '\nPiezas que combinan entre sí. Completa una (de a una o junta) y te llevas su premio.'
    + '\n-# Junta sale **' + pct(dc.col) + ' %** más barata, y con Pase Premium **' + pct(dc.col_prem) + ' %**. Si ya tienes alguna, pagas sólo las que faltan.')];
  for (const [id, j] of cols) {
    const sin = TI.precioColeccion(cat, id, new Set(), false), con = TI.precioColeccion(cat, id, new Set(), true);
    const premio = j.premio && cat.piezas[j.premio] ? '\n-# 🏅 Premio: **' + cat.piezas[j.premio].n + '**, que no se vende' : '';
    dentro.push(V.sep(), V.T('### ' + j.n + '\n' + j.piezas.length + ' piezas · junta **' + miles(sin.precio) + '** · con Premium **' + miles(con.precio) + '**'
      + premio + '\n-# ' + j.piezas.map((x) => RZ_EMOJI[cat.piezas[x].r] + ' ' + cat.piezas[x].n).join(' · ')));
    dentro.push(...galerias(cat, j.piezas, im, ahora));
  }
  const ops = cols.map(([id, j]) => ['c:' + id, j.n, j.piezas.length + ' piezas · junta ' + miles(TI.precioColeccion(cat, id, new Set(), false).precio) + ' PdT', '🧩']);
  return publico(V.COLOR.verde, dentro, menus('col', ops, '🔍 Ver una colección de cerca').concat([enlaces()]));
}

/** El índice: cuántas hay de cada cosa, las rarezas con su precio y las marcas */
export function indiceMsg(cat, ahora) {
  const pct = (f) => Math.round((1 - (Number(f) || 1)) * 100);
  const dc = cat.desc || {};
  const grupos = GRUPOS.map((g) => [g, delGrupo(cat, g)]).filter((x) => x[1].length);
  const total = grupos.reduce((a, x) => a + x[1].length, 0);
  const cols = Object.values(cat.colecciones || {}).filter((j) => j.piezas.every((x) => visible(cat, x))).length;
  const usadas = new Set(Object.keys(cat.piezas).filter((id) => visible(cat, id))
    .flatMap((id) => marcas(cat, id, ahora).map((m) => m[0]).concat(cat.piezas[id].t.includes('inc') ? ['✨'] : [])));
  const dentro = [
    DR.im('p_tiendatodo', 'Todo lo de la Tienda'),
    V.T('Todo lo que puedes ponerte con tus **Puntos de Tienda**, por grupo y por colección.'
      + ' Debajo de cada grupo, **Ver de cerca** te muestra una pieza grande y tu precio, sólo a ti.\n-# ' + total + ' piezas'
      + (cols ? ' · ' + cols + (cols === 1 ? ' colección' : ' colecciones') : '')),
    V.T(D.puntos(grupos.map(([g, ids]) => g.emoji + ' ' + D.fuerte(g.t) + ' · ' + cuenta(cat, ids))
      .concat(cols ? ['🧩 ' + D.fuerte('Colecciones') + ' · ' + cols] : []), { g: G })),
    V.sep(),
    V.T('### Las rarezas y su precio\n' + BV.RAREZAS.map((n, r) => RZ_EMOJI[r] + ' **' + n + '** · ' + miles((cat.precios || [])[r]) + ' Puntos').join('\n')),
    usadas.size ? V.T('### Las marcas\n' + Object.values(MARCA).filter((m) => usadas.has(m[0])).map((m) => m[0] + ' ' + m[1]).join('\n')
      + '\n-# Lo que no tiene marca se compra cuando quieras en la Tienda, y también puede salir en la vitrina.') : null,
    V.sep(),
    V.T(D.e('check', G) + ' ' + D.fuerte('Lo que compras es tuyo para siempre') + ' y los precios nunca suben.\n'
      + '👑 Con Pase Premium, **' + pct(dc.prem) + ' %** menos en cada pieza (menos las ediciones).\n'
      + '-# La vitrina de hoy está al final del canal: cambia cada día a las 12:00 AM ET.'),
  ];
  return publico(V.COLOR.mag, dentro, [enlaces()]);
}

// ── 🛍️ la vitrina de hoy ─────────────────────────────────────────────────────────────────────────────────────────────
/**
 * La vitrina de hoy, para el canal: UN mensaje (Dlx, 28/11/2026: «¿no puedes juntar todos los embeds?»). `cat`: el de
 * `catalogo(o, ahora)`. `tapar`: las primeras `TAPADAS` van tapadas como en la página y NO se muestran (sólo cuántas son);
 * `extras`: las del catálogo que completan hasta `EN_CANAL` (`extrasDelDia()`), al final y marcadas «🔄».
 *
 * 📐 Arriba, UNA galería con las imágenes grandes de todas (una galería es un solo componente, tenga las que tenga: así
 * entran cinco con sus tres botones en los 40 de Discord); debajo, cada pieza con su número, su precio y sus botones; abajo
 * de todo, lo tuyo: tus ofertas, el drop, tus Puntos de Tienda, tus cartas y tu perfil.
 */
export function vitrinaMsg(cat, ahora, im, img = IMG, tapar = false, extras = []) {
  const ids = ((cat.vitrina || {}).ids || []).filter((id) => visible(cat, id));
  if (!ids.length) return null;
  const n = Math.min(TAPADAS, ids.length);
  const cambia = Math.floor(cambiaVitrina(ahora) / 1000);
  const tapadas = tapar ? ids.slice(0, n) : [];
  const vistas = ids.filter((id) => !tapadas.includes(id));
  const ex = (extras || []).filter((id) => visible(cat, id) && !ids.includes(id));
  const todas = vistas.concat(ex);
  const ban = BV.franja('vitrina', img);
  const pie = V.T('🎁 ' + D.fuerte(tapar ? 'Las primeras ' + n + ' llegan tapadas' : 'En la página, las primeras ' + n + ' llegan tapadas por un regalo')
    + ': destápalo gratis y puede salir la pieza con descuento, Puntos de Tienda, un Drop o la pieza gratis. Lo que sale es sólo para ti y sólo por hoy.\n'
    + D.linea(G) + '\n👑 Con Pase Premium, ' + Math.round((1 - (Number((cat.desc || {}).prem) || 1)) * 100) + ' % menos en cada una.'
    + ' Toca **Mis ofertas** para ver tus precios y lo que ya destapaste.');
  // 🙋 lo tuyo (28/11/2026, Dlx: «agrega un botón de mis puntos de tienda, mis cartas, mi perfil»): contesta sólo a quien toca
  const tuyo = [V.boton('Mis ofertas', 'bzn:vit', 1, { emoji: { name: '🎁' } }), V.boton('Reclama tu drop', 'bzn:drop', 2, { emoji: { name: '🐉' } }),
    V.boton('Mis Puntos de Tienda', 'bzn:pts', 2, { emoji: { name: '💰' } }), V.boton('Mis cartas', 'bzn:card', 2, { emoji: { name: '🃏' } }),
    V.boton('Mi perfil', 'bzn:perfil', 2, { emoji: { name: '👤' } })];
  const num = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
  /** `k`: cuántas llevan sus botones (el resto, en la lista y el menú de siempre) */
  /**
   * 🖼️ CADA PIEZA CON SU IMAGEN GRANDE Y SUS BOTONES DEBAJO (Dlx, 28/11/2026, viendo la galería de las cinco juntas: «no me
   * gusta así, o sea que cada uno muestre la previa como lo hace ahora y cada uno tenga su botón así»). Son 6 componentes por
   * pieza (su galería de una, su texto, su fila y tres botones) y Discord deja 40: para que entren cinco, el pie del regalo va
   * con el título, la franja sólo si sobra lugar, y abajo lo tuyo y «Abrir la Tienda» (el Inventario está en «Mi perfil»).
   * `k`: cuántas van así (el resto, en la lista y el menú de siempre); `conBan`: con la franja arriba.
   */
  const armar = (k, conBan) => {
    const con = todas.slice(0, k), resto = todas.slice(k);
    const dentro = [
      conBan && ban ? V.galeria({ media: { url: ban }, description: 'La vitrina de hoy' }) : null,
      V.T(D.titulo('La vitrina de hoy', { g: G, emoji: '🛍️' }) + '\n-# ' + fecha(ahora) + ' · ' + todas.length + (todas.length === 1 ? ' pieza' : ' piezas')
        + (ex.length ? ' (' + ex.length + ' del catálogo que rotan)' : '') + (tapadas.length ? ' y ' + tapadas.length + ' tapadas en la página' : '')
        + ' · cambia <t:' + cambia + ':R> (12:00 AM ET)\n' + pie.content),
    ];
    // 🎁 las tapadas NO se muestran acá (Dlx, 28/11/2026: «los 5 que no se envuelven en regalo deberían aparecer en tienda»)
    for (const id of con) {
      const p = cat.piezas[id], i = todas.indexOf(id);
      if (im.hay(id)) dentro.push(V.galeria({ media: { url: im.url(id) }, description: desc(cat, id, ahora) }));
      dentro.push(V.T((num[i] || '') + ' **' + p.n + '** · ' + linea(cat, id, ahora).replace(/^\S+ \*\*[^*]*\*\* · /, '')
        + '\n-# ' + lugarDe(p) + (ex.includes(id) ? ' · 🔄 del catálogo, cambia cada día' : '')));
      const bs = botonesPieza(cat, id, ahora);
      if (bs.length) dentro.push(V.fila(...bs));
    }
    if (resto.length) dentro.push(V.T(resto.map((id) => '> ' + (num[todas.indexOf(id)] || '') + ' ' + linea(cat, id, ahora) + ' · ' + lugarDe(cat.piezas[id])).join('\n')));
    const ops = resto.map((id) => opcion(cat, id, ahora));
    return { flags: V.V2, components: [V.caja(V.COLOR.mag, dentro)].concat(menus('v', ops, '🔍 Ver una pieza de cerca'),
      [V.fila(...tuyo), V.fila(V.enlace('Abrir la Tienda', URL_TIENDA, '🛍️'))]), allowed_mentions: { parse: [] } };
  };
  const cabe = (m) => { const r = V.medir(m, { filasAdentro: true }); return r.componentes <= V.TOPES.componentes && r.imagenes <= V.TOPES.imagenes; };
  for (let k = todas.length; k >= 0; k--) {
    for (const conBan of [true, false]) {
      const m = armar(k, conBan);
      if (cabe(m)) return m;
    }
  }
  return entra(armar(0, false));
}

// ── 🔄 «ADEMÁS, HOY»: LAS QUE COMPLETAN LA VITRINA (28/11/2026). Dlx: «completa con 2 del catálogo que roten». En la
// página las primeras `TAPADAS` de la vitrina llegan tapadas, así que en el canal se veían 3. Se completa hasta
// `EN_CANAL` con piezas del catálogo que cambian cada día (la misma medianoche del este que la vitrina), en un mensaje
// en el mismo mensaje que la vitrina (ver `vitrinaMsg()`).
export const EN_CANAL = 5;
/**
 * Las piezas del catálogo de hoy para completar: cabezas (no versiones), que se vendan hoy, sin Premium (las compra
 * cualquiera), con imagen, y que no estén en la vitrina. Mezcladas con el día como semilla: el mismo día, las mismas. Pura.
 */
export function extrasDelDia(cat, ahora, im, n) {
  if (!(n > 0)) return [];
  const enVit = new Set((cat.vitrina || {}).ids || []);
  const dia = diaVitrina(ahora);
  const cand = cabezas(cat, Object.keys(cat.piezas).filter((id) => visible(cat, id))).filter((id) => {
    const t = cat.piezas[id].t || [];
    return !enVit.has(id) && !TI.vendible(cat, id, ahora) && !t.includes('prem') && im.hay(id);
  });
  return cand.map((id) => [firma(dia + ':' + id), id]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).slice(0, n).map((x) => x[1]);
}
/** Cuántas piezas muestra la vitrina en el canal (las que no van tapadas). Pura. */
export function vistasVitrina(cat, tapar) {
  const ids = ((cat.vitrina || {}).ids || []).filter((id) => visible(cat, id));
  return tapar ? Math.max(0, ids.length - Math.min(TAPADAS, ids.length)) : ids.length;
}

/**
 * Todos los mensajes del canal, en orden: `[{k, m}]` (sin los que no tienen nada). `cat`: el de hoy (`catalogo(o, ahora)`);
 * `arteV`: la versión del arte del objeto (las imágenes sólo si coinciden). `o.tapar`: ver `vitrinaMsg()`.
 */
export function mensajes(cat, ahora, arteV, img = IMG, o = {}) {
  if (!cat || !cat.piezas) return [];
  const im = imagenes(img, arteV);
  // 🛍️ SÓLO LA VITRINA (28/11/2026, Dlx: «te pasaste en tienda… la idea es que ahí pongas algunos items, no todos… como la
  // vitrina que cambia cada día»). El catálogo entero (`indiceMsg`, `grupoMsg`, `coleccionesMsg`) se publicó una vez y se
  // sacó: con `o.todo` se arma igual (las pruebas lo miran), pero el canal no lo publica
  const out = o.todo ? [['indice', indiceMsg(cat, ahora)]].concat(GRUPOS.map((g) => [g.k, grupoMsg(cat, g, ahora, im)]),
    [['col', coleccionesMsg(cat, ahora, im)]]) : [];
  // 🔄 con las que la completan hasta `EN_CANAL` (Dlx: «completa con 2 del catálogo que roten»), en el MISMO mensaje
  // (Dlx: «¿no puedes juntar todos los embeds?»)
  out.push(['vitrina', vitrinaMsg(cat, ahora, im, img, !!o.tapar, extrasDelDia(cat, ahora, im, EN_CANAL - vistasVitrina(cat, !!o.tapar)))]);
  return out.filter((x) => x[1]).map(([k, m]) => ({ k, m }));
}

// ── 🔍 «Ver de cerca» (efímero, a quien toca: `bzn:pz`, bot/buzon_botones.js) ─────────────────────────────────────────
const NO_VENDE = {
  no_esta: '🔄 Hoy no está en la vitrina: sale algunos días. Te aviso si la pones en tu lista (♡) en la página.',
  fuera_de_fecha: '⏳ Hoy no se vende: tiene su fecha.', todavia_no: '🔢 Todavía no sale a la venta.', cerrada: '🔢 Esa edición ya cerró.',
  premio: '🏅 No se vende: es el premio de una colección.', incluida: '✨ Viene gratis con su pieza.',
};
/**
 * El mensaje de una pieza o una colección (`c:<id>`) de cerca. `S`: lo de `/avisos/tienda` de quien toca (el catálogo de
 * hoy y lo suyo). Pura.
 */
export function deCerca(S, valor, ahora = Date.now(), img = IMG) {
  const aviso = (t) => V.avisoMsg(t, enlaces());
  if (!S || !S.ok) return aviso('No pude: prueba de nuevo en un minuto.');
  if (!S.abierta && !S.ensayo) return aviso('La Tienda todavía no abrió.');
  const cat = S.cat || {};
  const im = imagenes(img, S.arte_v);
  const yo = S.yo || {};
  const tiene = new Set((yo.inv || []).map((x) => x.p));
  const prem = !!yo.prem;
  const v = String(valor || '');
  if (v.startsWith('c:')) {
    const id = v.slice(2), j = (cat.colecciones || {})[id];
    if (!j || !j.piezas.every((x) => visible(cat, x))) return aviso('Esa colección ya no está.');
    const mia = (yo.colecciones || {})[id];
    const r = TI.precioColeccion(cat, id, tiene, prem);
    const dentro = [...galerias(cat, j.piezas, im, ahora),
      V.T('## 🧩 ' + j.n + (j.d ? '\n' + j.d : '') + '\n' + j.piezas.map((x) => '> ' + (tiene.has(x) ? '✅ ' : '') + lineaCorta(cat, x, ahora)).join('\n')),
      V.T(mia && mia.completa ? D.e('check', G) + ' ' + D.fuerte('Ya la completaste.')
        : (tiene.size && r.falta.length < j.piezas.length ? 'Tienes ' + (j.piezas.length - r.falta.length) + ' de ' + j.piezas.length + '. ' : '')
          + 'Te sale **' + miles(r.precio) + '** Puntos de Tienda' + (r.falta.length < j.piezas.length ? ' lo que te falta' : ' junta')
          + (prem ? ' con tu Premium.' : '.') + (j.premio && cat.piezas[j.premio] ? '\n🏅 Completa, te llevas **' + cat.piezas[j.premio].n + '**.' : ''))];
    return V.mensaje({ efimero: true, color: V.COLOR.verde, dentro, filas: [enlaces()], sinVincular: true });
  }
  if (!visible(cat, v)) return aviso('Esa pieza ya no está en la Tienda.');
  const p = cat.piezas[v];
  const cab = p.g && visible(cat, p.g) ? p.g : v;
  const vs = versiones(cat, cab);
  const pr = precioDe(cat, v, ahora);
  const base = (cat.precios || [])[p.r] || 0;
  const tuyo = prem && !(p.t || []).includes('num') && !pr.gratis ? Math.round(base * ((cat.desc || {}).prem || 1)) : pr.n;
  const no = TI.vendible(cat, v, ahora);
  const estado = tiene.has(v) ? D.e('check', G) + ' ' + D.fuerte('Ya es tuya.') + ' Póntela en tu Inventario.'
    : (p.t || []).includes('prem') && !prem ? '👑 Es sólo para el Pase Premium.'
      : no ? NO_VENDE[no] || 'Hoy no se vende.'
        : ((cat.vitrina || {}).ids || []).includes(v) ? '🛍️ ' + D.fuerte('Hoy está en la vitrina.') : '✅ A la venta en la Tienda.';
  const cols = Object.values(cat.colecciones || {}).filter((j) => j.piezas.includes(v));
  const grande = im.hay(v) ? V.galeria({ media: { url: im.url(v) }, description: desc(cat, v, ahora) }) : null;
  const otras = vs.filter((x) => x !== v);
  const dentro = [grande,
    V.T('## ' + p.n + '\n-# ' + RZ(p.r) + ' · ' + lugarDe(p) + (p.d ? '\n' + p.d : '')),
    V.T((pr.gratis ? '🎁 **Gratis** por ahora' : 'Precio: **' + pr.txt + '** Puntos de Tienda'
      + (prem && tuyo !== pr.n ? '\n👑 Con tu Premium: **' + miles(tuyo) + '**' : !prem && !(p.t || []).includes('num') && !(p.t || []).includes('prem') && tuyo === pr.n && (cat.desc || {}).prem < 1
        ? '\n-# Con Pase Premium: ' + miles(Math.round(base * cat.desc.prem)) : ''))
      + marcas(cat, v, ahora).map((m) => '\n' + m[0] + ' ' + m[1]).join('') + '\n' + estado
      + cols.map((j) => '\n🧩 Es de la colección **' + j.n + '**: junta sale más barata.').join('')),
    otras.length ? V.T('**' + (vs.every((x) => cat.piezas[x].t.includes('inc')) ? '✨ Incluidas gratis con la pieza' : 'Sus versiones') + '** · ' + otras.length) : null,
    ...(otras.length ? galerias(cat, otras.slice(0, 27), im, ahora) : []),
  ];
  // 🛒 lo que se puede hacer con ella (28/11/2026): comprar (si no es tuya y se vende), ponértela (si es tuya), probarla,
  // tu lista (te avisa la campana cuando entra en la vitrina o baja) y regalarla (en la página: ahí se elige a quién)
  const mia = tiene.has(v);
  const enLista = (yo.deseos || []).includes(v);
  const t = p.t || [];
  const seRegala = !(p.c === 'serv' || t.some((x) => ['num', 'prem', 'col', 'gratis', 'inc'].includes(x)) || (cat.gratis || {})[v]);
  const acciones = (mia ? [] : botonesPieza(cat, v, ahora, { mas: false }).filter((b) => !b.url))
    .concat(mia && (SE_PRUEBA(p) || p.c === 'perfil') ? [V.boton('Ponérmela', 'bzn:tpn:' + v, 3, { emoji: { name: '✅' } })] : [])
    .concat(p.c === 'serv' && !no && !mia ? [V.enlace('Cambiar mi AKA', URL_AKA, '✏️')] : [])
    .concat(SE_PRUEBA(p) ? [V.enlace('Probarme', urlProbar(v), '👕')] : [])
    .concat(mia ? [] : [V.boton(enLista ? 'En tu lista' : 'A mi lista', 'bzn:tl:' + v + ':' + (enLista ? 0 : 1), 2, { emoji: { name: enLista ? '💖' : '🤍' } })])
    .concat(seRegala && !no ? [V.enlace('Regalar', urlVer(v), '🎁')] : []);
  return V.mensaje({ efimero: true, color: BV.RAREZA_COLOR[p.r], dentro, filas: [acciones, enlaces()], sinVincular: true });
}

// ── 🔁 el objeto: el estado, la vuelta y la ruta del ciclo ──────────────────────────────────────────────────────────
const SNOW = /^\d{15,22}$/;
const UA = 'DiscordBot (https://underlegends.pages.dev, 1)';
const vacio = () => ({ on: false, canal: CANAL, tapar: false, msgs: {}, firmas: {}, dia: '', t: 0, ult: null });
export const estadoDe = (o) => Object.assign(vacio(), o.leer(ESTADO) || {});
const pedirDc = (o, ruta, metodo, cuerpo) => fetch('https://discord.com/api/v10' + ruta, { method: metodo,
  headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': UA, 'Content-Type': 'application/json' },
  body: cuerpo ? JSON.stringify(cuerpo) : undefined });

/**
 * Publica o edita lo que cambió, en orden, hasta `tope` pedidos a Discord. Lo que no se pudo queda para la próxima
 * (la firma vieja). `{hechos: [[clave, 'editado'|'nuevo'|'igual'|error]], pedidos}`
 */
/**
 * 📦 El mismo mensaje con una galería menos (la última del recuadro; la franja de arriba no se toca), o `null` si no
 * queda ninguna que sacar. Para el 413 de Discord (28/11/2026: el de los fondos, 40 imágenes y 1,8 MB, «Request entity too
 * large»): el tope que manda no es sólo cuántas imágenes, también cuánto pesan, y eso no se sabe desde acá. Pura.
 */
export function achicar(m) {
  const x = JSON.parse(JSON.stringify(m));
  const caja = (x.components || []).find((c) => c.type === 17);
  const i = caja ? caja.components.map((c) => c.type).lastIndexOf(12) : -1;
  if (i <= 0) return null;
  caja.components.splice(i, 1);
  return x;
}
//: cuántas veces se achica un mensaje que da 413 antes de dejarlo para la próxima vuelta
export const ACHICAR_MAX = 6;

export async function aplicar(o, st, lista, tope = POR_VUELTA) {
  const out = { hechos: [], pedidos: 0 };
  // un pedido que da 413 se repite con una galería menos (`achicar()`), hasta `ACHICAR_MAX` veces. La firma es la del
  // mensaje entero: así la próxima vuelta no lo vuelve a editar por eso
  const enviar = async (ruta, metodo, m0) => {
    let x = m0, r = null;
    for (let n = 0; n <= ACHICAR_MAX && x; n++) {
      if (n) out.pedidos += 1;
      try { r = await pedirDc(o, ruta, metodo, x); } catch (e) { r = null; }
      if (!r || r.status !== 413) return r;
      x = achicar(x);
    }
    return r;
  };
  for (const { k, m } of lista) {
    const f = firma(m);
    if (st.msgs[k] && st.firmas[k] === f) { out.hechos.push([k, 'igual']); continue; }
    if (out.pedidos >= tope) { out.hechos.push([k, 'después']); continue; }
    let r = null;
    if (st.msgs[k]) {
      out.pedidos += 1;
      r = await enviar(`/channels/${st.canal}/messages/${st.msgs[k]}`, 'PATCH', m);
      if (r && r.ok) { st.firmas[k] = f; out.hechos.push([k, 'editado']); continue; }
      if (!r || r.status !== 404) { out.hechos.push([k, r ? r.status : 'red']); break; }
      // 404: lo borraron. Se manda otro (queda abajo de todo: el orden se pierde sólo para ése)
      delete st.msgs[k];
      if (out.pedidos >= tope) { out.hechos.push([k, 'después']); continue; }
    }
    out.pedidos += 1;
    r = await enviar(`/channels/${st.canal}/messages`, 'POST', m);
    const j = r && r.ok ? await r.json().catch(() => ({})) : {};
    if (!j.id) { out.hechos.push([k, r ? r.status : 'red']); break; }
    st.msgs[k] = String(j.id);
    st.firmas[k] = f;
    out.hechos.push([k, 'nuevo']);
  }
  return out;
}

/** Lo que hay que mostrar hoy, del objeto: `[{k, m}]`, o `null` si la Tienda no está abierta */
export function armarDe(o, ahora, img = IMG, st = estadoDe(o)) {
  const cat = TI.catalogo(o, ahora);
  if (!cat || !cat.abierta) return null;
  return mensajes(cat, ahora, o.leer('tienda_arte_v') || '', img, { tapar: st.tapar });
}

/**
 * 🔁 La vuelta del vigía (cada 5 minutos, `vigilar()` de avisos.js). Apagada, nada. Prendida, sólo si cambió el día de la
 * vitrina o pasó `CADA` desde la última mirada (o quedó algo pendiente): arma todo y edita lo que cambió.
 */
export async function vuelta(o, ahora = Date.now(), img = IMG, forzar = false) {
  const st = estadoDe(o);
  if (!st.on) return { ok: true, apagada: true };
  const dia = diaVitrina(ahora);
  if (!forzar && st.dia === dia && ahora - st.t < CADA && !st.pend) return { ok: true, nada: true };
  if (!o.env || !o.env.DISCORD_TOKEN || !SNOW.test(st.canal)) return { ok: false, error: 'sin token o sin canal' };
  const lista = armarDe(o, ahora, img, st);
  if (!lista) { st.t = ahora; st.dia = dia; o.guardar(ESTADO, st); return { ok: true, cerrada: true }; }
  const r = await aplicar(o, st, lista);
  st.pend = r.hechos.some((h) => h[1] !== 'igual' && h[1] !== 'editado' && h[1] !== 'nuevo');
  st.dia = dia;
  st.t = ahora;
  // sólo números y claves: ni un nombre de pieza en el estado
  st.ult = { t: ahora, pedidos: r.pedidos, hechos: r.hechos.filter((h) => h[1] !== 'igual') };
  o.guardar(ESTADO, st);
  return { ok: true, pedidos: r.pedidos, hechos: r.hechos };
}

/**
 * `/avisos/tienda-discord` (con la clave del ciclo: `python bot/tienda_discord.py`). `accion`:
 *   estado     prendida o no, el canal, qué mensajes hay y la última vuelta (sólo claves y números)
 *   vista      los mensajes que saldrían hoy, SIN publicar (para mirarlos antes: traen nombres, no se imprimen)
 *   prender    `on` y publica ya (`canal` y `tapar` opcionales)
 *   apagar     `off`: los mensajes quedan como están (borrarlos es de Dlx, a mano)
 *   ahora      una vuelta ya, aunque no haya cambiado el día
 */
export async function ruta(o, d, ahora = Date.now(), img = IMG) {
  const st = estadoDe(o);
  const a = String((d && d.accion) || 'estado');
  const resumen = () => ({ ok: true, on: st.on, canal: st.canal, tapar: st.tapar, msgs: st.msgs, dia: st.dia, t: st.t, ult: st.ult,
    claves: CLAVES });
  if (a === 'estado') return resumen();
  if (a === 'vista') {
    const lista = armarDe(o, ahora, img, Object.assign({}, st, d.tapar !== undefined ? { tapar: !!d.tapar } : {}));
    if (!lista) return { ok: false, error: 'la Tienda no está abierta o no hay catálogo', estado: 409 };
    return { ok: true, mensajes: lista.map(({ k, m }) => ({ k, m, medida: V.medir(m, { filasAdentro: true }), firma: firma(m) })) };
  }
  if (a === 'apagar') { st.on = false; o.guardar(ESTADO, st); return resumen(); }
  if (a === 'prender' || a === 'ahora') {
    if (a === 'prender') {
      if (d.canal !== undefined) { if (!SNOW.test(String(d.canal))) return { ok: false, error: 'canal', estado: 400 }; st.canal = String(d.canal); }
      if (d.tapar !== undefined) st.tapar = !!d.tapar;
      st.on = true;
      // lo que se publicaba antes (el catálogo entero) sale del estado: el canal ya no lo edita (borrar esos mensajes es de Dlx)
      for (const k of Object.keys(st.msgs)) if (!CLAVES.includes(k)) { delete st.msgs[k]; delete st.firmas[k]; }
      o.guardar(ESTADO, st);
    }
    if (!st.on) return { ok: false, error: 'apagada: primero --prender', estado: 409 };
    const r = await vuelta(o, ahora, img, true);
    return Object.assign(resumen(), estadoDe(o), { vuelta: r });
  }
  return { ok: false, error: 'accion', estado: 400 };
}
