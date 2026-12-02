// 🎁 LOS BOTONES DEL BUZÓN QUE DAN ALGO (28/11/2026). Dlx: «El buzón debería tener botones que funcionen y que den algo.
// En tienda mostrar algunos objetos de la tienda en realidad y un botón con más… y reclama tu drop diario».
//
//   «🎁 Reclama tu drop diario» (`bzn:drop`)  reclama y abre los drops del día de quien toca, con las MISMAS reglas que la
//        página —uno por día (medianoche del este), sólo Miembros de DRA—, porque los pide al mismo lugar: el de la Tienda
//        (`tiendaAccion` 'drop' de bot/tienda.js) y el del Pase (`paseDiaAbrir()` de bot/avisos.js; el domingo, el Star si
//        abriste los seis de antes). Qué salió, con el GIF de su rareza, y «ya está en tu Inventario». Si ya los
//        reclamaste, cuándo sale el próximo (hora del este). `DROPS_DIA` dice cuáles: hoy los dos.
//   «🛍️ La vitrina de hoy» (`bzn:vit`)  cuatro piezas de verdad de la vitrina de hoy (`vitrinaDelDia()`), con su imagen
//        (bot/buzon_img.py), su nombre, su rareza y su precio, y «Ver más en la Tienda». Las tapadas por un regalo NO se
//        destapan acá: va su caja (abrirlas es de la página); las que ya destapaste se ven con tu oferta.
//   «🃏 Mi tarjeta» (`bzn:card`)  tu carta, la misma que `/card` (el Worker la arma: `tarjeta` en `H`).
//
// Todo de quien TOCÓ (Discord lo firma) y sólo para él (efímero): en un hilo privado también pueden tocar los moderadores,
// y cada uno se lleva lo suyo. El freno de clics (`frenado`) lo pone worker.js antes de llegar acá, y el objeto puede estar
// dormido: «un momento» primero y el mensaje después (`H.pensando`, el `pensandoYEditar()` del Worker).
// 🔴 NUNCA UN DM: la respuesta es la de la interacción (herramientas/sin_dm.py).
import * as V from './vista.js';
import * as BV from './buzon_vista.js';
import * as IMG from './buzon_img.js';
// 🎀 la decoración de DRA (28/11/2026): el título, el punto blanco, la línea. Todo esto se toca en un hilo de DRA
import * as D from './deco.js';
// 🛍️ «Ver de cerca» de los mensajes del canal de la Tienda (`bzn:pz`, 28/11/2026): bot/tienda_dc.js arma la ficha
import * as TDC from './tienda_dc.js';
import * as TI from './tienda.js';

export const HUB = 'https://underlegends.pages.dev';
export const URL_TIENDA = HUB + '/freestyle-rap/tienda';
export const URL_DROPS = HUB + '/freestyle-rap/?drops=1';
export const URL_TARJETAS = HUB + '/freestyle-rap/tarjetas';
//: los drops del día que reclama el botón: el de la Tienda y el del Pase (los dos son uno por día y de los Miembros)
export const DROPS_DIA = ['tienda', 'pase'];
export const ACCIONES = ['drop', 'vit', 'card', 'nota', 'pz', 'tc', 'tcs', 'tm', 'tl', 'tpn', 'pts', 'perfil'];
//: el servidor de estas respuestas (el hilo del buzón vive en DRA): los emojis de DRA se ven
const G = D.DRA;
export const VITRINA_N = 4;
//: lo que dice cada pieza de dónde va (como la Tienda: `RANURA` y `LUGARES_F` de web/src/tienda3.jsx)
export const LUGAR = { aro: 'Aro', deco: 'Decoración', nom: 'Nombre', carta: 'Efecto de carta', perfil: 'Perfil', serv: 'Nombre',
  fp: 'Fondo · Perfil', fv: 'Fondo · VS', fe: 'Fondo · Escenario', fd: 'Fondo · Discord', ff: 'Fondo · Ficha', fr: 'Fondo · Ranking' };

const QUIEN = /^[0-9]{5,25}$/;
const miles = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const alObjeto = (env, ruta, cuerpo) => env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/' + ruta, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo || {}),
}).then((r) => r.json()).catch(() => ({ error: 'red' }));
/** Su perfil de la Liga (`d:`), que la Tienda acepta como verificado (`verificado()` de bot/tienda.js) */
async function perfilDe(env, quien) {
  try { return (env.KV && (await env.KV.get('d:' + quien))) || ''; } catch (e) { return ''; }
}
const aviso = (txt, botones) => V.avisoMsg(txt, botones);
const FALLO = 'No pude: prueba de nuevo en un minuto.';

// ═══ 🎁 el drop del día ════════════════════════════════════════════════════════════════════════════════════════════
/** Lo que contestó el objeto, en una forma: `{fuente, nuevo, ya, error, r}`. Pura. */
export function leerDrop(fuente, r) {
  const x = r || {};
  if (fuente === 'tienda') {
    if (x.ok) return { fuente, nuevo: true, r: x };
    if (x.error === 'ya') return { fuente, ya: true };
    if (x.error === 'no_miembro' || x.error === 'verificate') return { fuente, error: 'verificate' };
    if (x.error === 'cerrada') return { fuente, error: 'cerrada' };
    return { fuente, error: 'fallo' };
  }
  if (x.ok) return x.ya ? { fuente, ya: true, r: x } : { fuente, nuevo: true, r: x };
  if (x.error === 'no_miembro') return { fuente, error: 'verificate' };
  if (x.error === 'sin_pase') return { fuente, error: 'cerrada' };
  return { fuente, error: 'fallo' };
}
const premio = (r) => (r.titulo ? 'el título **«' + r.titulo + '»**' + (r.puntos ? ' y **+' + miles(r.puntos) + '** Puntos de Tienda' : '')
  : '**+' + miles(r.puntos) + '** Puntos de Tienda');
const DE = { tienda: ['🛍️', 'El de la Tienda', 'Tienda'], pase: ['🎟️', 'El del Pase', 'Pase'] };

/** El mensaje de lo que salió (efímero). `res`: `leerDrop()` de cada fuente. Pura. */
export function mensajeDrop(res, ahora = Date.now(), img = IMG) {
  const prox = BV.medianocheET(ahora);
  const cuando = '-# ⏰ Los próximos salen a las **12:00 AM ET** (' + BV.falta(prox - ahora) + ').';
  const nuevos = res.filter((x) => x.nuevo), ya = res.filter((x) => x.ya);
  const filas = [[V.enlace('Ver mis drops', URL_DROPS, '🐉'), V.enlace('Ir a la Tienda', URL_TIENDA, '🛍️')]];
  if (!nuevos.length && !ya.length) {
    if (res.some((x) => x.error === 'verificate')) {
      return V.mensaje({ efimero: true, dentro: [V.T('🔒 Los drops del día son de los **Miembros de DRA**: verifícate y vuelve a tocar el botón.')],
        filas: [[V.BOTON_VINCULAR]] });
    }
    if (res.every((x) => x.error === 'cerrada')) return aviso('El drop del día todavía no está: vuelve en un rato.');
    return aviso(FALLO);
  }
  const ban = BV.franja('drop', img);
  const linea = (x) => {
    const r = x.r || {};
    const nom = r.nombre || BV.RAREZAS[Number(r.rareza) || 0] || '';
    const que = r.star ? 'Star Dragon' : 'Drop';
    return DE[x.fuente][0] + ' **' + DE[x.fuente][2] + ' · ' + que + ' ' + nom + '**: te llevas ' + premio(r) + '.'
      + (!r.titulo && r.repe ? '\n-# Te tocó «' + String(r.repe).slice(0, 40) + '», que ya es tuyo: va en Puntos.' : '')
      + (r.sin_tope ? '\n-# Esta semana ya pasaste el tope: lo de arriba de 10.000 va a la mitad.' : '');
  };
  if (!nuevos.length) {
    // ya los reclamó: lo que le salió (el del Pase lo dice el objeto; el de la Tienda, no) y cuándo vuelve
    const dijo = ya.filter((x) => x.r && x.r.nombre);
    return V.mensaje({ efimero: true, color: V.COLOR.mag, filas,
      dentro: [ban ? V.galeria({ media: { url: ban }, description: 'Tu drop diario' }) : null,
        V.T('### ' + D.e('check', G) + ' Ya reclamaste tu drop de hoy'
          + (dijo.length ? '\n' + D.puntos(dijo.map((x) => DE[x.fuente][0] + ' ' + DE[x.fuente][1] + ': ' + x.r.nombre + ' · ' + premio(x.r)), { g: G }) : '')
          + '\n' + cuando)] });
  }
  const mejor = nuevos.reduce((a, x) => (Number(x.r.rareza) > Number(a.r.rareza) ? x : a), nuevos[0]);
  const rz = Math.max(0, Math.min(4, Number(mejor.r.rareza) || 0));
  const anim = mejor.r.star ? 'star' : 'drop';
  const gif = mejor.r.titulo ? BV.gifDrop(anim, 'titulo', rz, mejor.r.titulo) : BV.gifDrop(anim, 'abre', rz);
  const notas = ya.map((x) => '-# ' + DE[x.fuente][1] + ' ya lo reclamaste hoy.')
    .concat(res.filter((x) => x.error === 'verificate').map((x) => '-# 🔒 ' + DE[x.fuente][1] + ' es de los Miembros de DRA.'));
  return V.mensaje({ efimero: true, color: BV.RAREZA_COLOR[rz], filas,
    dentro: [V.galeria({ media: { url: gif }, description: 'Drop abierto: ' + (BV.RAREZAS[rz] || '') }),
      V.T(D.titulo(nuevos.length === 1 ? 'Tu drop del día' : 'Tus ' + nuevos.length + ' drops del día', { g: G, emoji: '🎁' }) + '\n'
        + D.puntos(nuevos.map(linea), { g: G })),
      V.T(D.linea(G) + '\n' + D.e('check', G) + ' ' + D.fuerte('Ya está en tu Inventario.')
        + (nuevos.some((x) => x.r.titulo) ? ' Los títulos van en Colección → Títulos.' : '')
        + '\n' + notas.concat([cuando]).join('\n'))] });
}

/** 🎁 Reclama y abre los drops del día de `quien` (los de `DROPS_DIA`), y el mensaje de lo que salió */
export async function reclamarDrop(env, quien, ahora = Date.now(), img = IMG) {
  if (!QUIEN.test(String(quien || ''))) return aviso('No pude saber quién eres: prueba de nuevo.');
  const de = DROPS_DIA.includes('tienda') ? await perfilDe(env, quien) : '';
  const res = [];
  // uno detrás del otro: el objeto atiende de a uno igual, y así el segundo ve lo que hizo el primero
  for (const f of DROPS_DIA) {
    const r = f === 'tienda' ? await alObjeto(env, 'tienda-accion', { accion: 'drop', quien, de })
      : await alObjeto(env, 'pase-dia', { quien });
    res.push(leerDrop(f, r));
  }
  return mensajeDrop(res, ahora, img);
}

// ═══ 🛍️ la vitrina de hoy ══════════════════════════════════════════════════════════════════════════════════════════
/** El precio de una pieza para quien mira, como `precioPieza()` de bot/tienda.js: gratis en su ventana, y con Premium su
 *  descuento (no en las ediciones). Pura. */
export function precio(cat, id, prem, ahora = Date.now()) {
  const p = cat.piezas[id];
  const g = (cat.gratis || {})[id];
  if (g && ahora >= g.desde && ahora < g.hasta) return 0;
  const base = (cat.precios || [])[p.r] || 0;
  return prem && !(p.t || []).includes('num') ? Math.round(base * ((cat.desc || {}).prem || 1)) : base;
}

/**
 * Lo que se muestra de la vitrina: `{piezas: [{id, i, n, lugar, rz, precio, oferta}], tapadas, img: [url…]}`. Las de un
 * regalo sin abrir NO (`regalos_dia`: las primeras `n` van tapadas), salvo que ya lo hayas abierto. Pura.
 */
export function vitrinaDe(S, ahora = Date.now(), img = IMG) {
  const cat = S.cat || {};
  const ids = ((cat.vitrina || {}).ids || []).filter((id) => (cat.piezas || {})[id]);
  const rg = (S.yo && S.yo.regalos_dia) || { n: Math.min(5, ids.length), ab: {} };
  const n = Number(rg.n) || 0, ab = rg.ab || {};
  const prem = !!(S.yo && S.yo.prem);
  const P = (img && img.PIEZAS) || {};
  const conImg = P.v && P.v === S.arte_v && P.base ? new Set(P.ids || []) : new Set();
  const piezas = [];
  let tapadas = 0;
  ids.forEach((id, i) => {
    if (i < n && !ab[i]) { tapadas += 1; return; }
    const p = cat.piezas[id];
    const of = ab[i] && ab[i].p === id ? ab[i] : null;
    piezas.push({ id, i, n: String(p.n || id), lugar: LUGAR[p.c] || '', rz: Number(p.r) || 0, precio: precio(cat, id, prem, ahora),
      oferta: of && of.k === 'pieza' && !of.usado ? { precio: Number(of.precio) || 0, desc: Number(of.desc) || 0 }
        : of && of.k === 'gratis' ? { gratis: true } : null,
      img: conImg.has(id) ? P.base + encodeURIComponent(id) + '.png' : '' });
  });
  return { piezas: piezas.slice(0, VITRINA_N), tapadas, total: ids.length };
}

/** El mensaje de la vitrina (efímero): la franja, una galería con cuatro piezas (y la caja de las tapadas si faltan), qué
 *  es cada una y cuánto cuesta, y «Ver más en la Tienda». Pura. */
export function mensajeVitrina(S, ahora = Date.now(), img = IMG) {
  if (!S || !S.ok) return aviso(FALLO);
  if (!S.abierta && !S.ensayo) return aviso('La Tienda todavía no abrió.');
  const v = vitrinaDe(S, ahora, img);
  const filas = [[V.enlace('Ver más en la Tienda', URL_TIENDA, '🛍️')]];
  if (!v.total) return aviso('La vitrina de hoy todavía no está: vuelve en un rato.', filas[0]);
  const ban = BV.franja('vitrina', img);
  const tapa = ((img && img.CUADROS) || {}).tapado || '';
  const fotos = v.piezas.filter((x) => x.img).map((x) => ({ media: { url: x.img },
    description: (x.n + ' · ' + (x.lugar ? x.lugar + ' · ' : '') + (BV.RAREZAS[x.rz] || '')).slice(0, 200) }));
  // la caja de las tapadas completa la galería, sólo si hay piezas con imagen (cuatro cajas solas no muestran nada)
  for (let k = fotos.length, f = fotos.length; f && k < VITRINA_N && k < f + v.tapadas && tapa; k++) {
    fotos.push({ media: { url: tapa }, description: 'Un artículo tapado: destápalo en la página' });
  }
  const linea = (x) => '**' + x.n + '** · ' + (x.lugar ? x.lugar + ' · ' : '') + (BV.RAREZAS[x.rz] || '') + ': '
    + (x.oferta && x.oferta.gratis ? '✓ te salió gratis'
      : x.oferta ? '~~' + miles(x.precio) + '~~ **' + miles(x.oferta.precio) + '** PdT · tu oferta −' + x.oferta.desc + ' %'
        : x.precio ? '**' + miles(x.precio) + '** PdT' : '**Gratis**');
  const prox = BV.medianocheET(ahora);
  return V.mensaje({ efimero: true, color: V.COLOR.mag, filas,
    dentro: [ban ? V.galeria({ media: { url: ban }, description: 'La vitrina de hoy' }) : null,
      V.T(D.titulo('La vitrina de hoy', { g: G, emoji: '🛍️' })),
      fotos.length ? V.galeria(...fotos) : null,
      v.piezas.length ? V.T(D.puntos(v.piezas.map(linea), { g: G })) : null,
      v.tapadas ? V.T('🎁 **' + (v.tapadas === 1 ? '1 artículo tapado' : v.tapadas + ' artículos tapados') + '**: destápalos gratis en la '
        + 'página. Puede salir la pieza con descuento, Puntos de Tienda, un Drop o la pieza gratis.') : null,
      V.T(D.linea(G) + '\n-# ' + v.total + ' piezas hoy · la vitrina cambia a las 12:00 AM ET (' + BV.falta(prox - ahora) + ')')] });
}

export async function vitrina(env, quien, ahora = Date.now(), img = IMG) {
  const de = await perfilDe(env, quien);
  return mensajeVitrina(await alObjeto(env, 'tienda', { quien: String(quien || ''), de }), ahora, img);
}

/** 🔍 Una pieza (o una colección, `c:<id>`) de cerca, desde el menú de un mensaje del canal de la Tienda (bot/tienda_dc.js):
 *  el catálogo de hoy y lo de quien toca, del mismo lugar que la vitrina */
export async function deCerca(env, quien, valor, ahora = Date.now(), img = IMG) {
  if (!/^(c:)?[A-Z]{1,3}[0-9]{1,3}$/.test(String(valor || ''))) return aviso('Ese menú ya no anda.');
  const de = await perfilDe(env, quien);
  return TDC.deCerca(await alObjeto(env, 'tienda', { quien: String(quien || ''), de }), String(valor), ahora, img);
}

// ═══ 🛒 comprar, la lista y ponérsela, desde el canal de la Tienda (28/11/2026) ═══════════════════════════════════════
// Dlx: «cada item debería tener su botón como comprar, más opciones, probarme» (los botones: `botonesPieza()` de
// bot/tienda_dc.js). La compra es la MISMA de la página —`tiendaAccion` 'comprar' de bot/tienda.js, por el objeto, que
// pone el precio, mira el saldo y las reglas— y en DOS toques como allá: el primero muestra el precio y tu saldo
// (`bzn:tc:<pieza>`), el segundo compra (`bzn:tcs:<pieza>`). Ningún número del mensaje se usa para cobrar.
//: lo que contesta el objeto cuando no se puede, en palabras (los códigos de `mal()` de bot/tienda.js)
export const COMPRA_NO = {
  saldo: 'No te alcanzan los Puntos de Tienda.', ya_la_tienes: 'Ya es tuya: póntela en tu Inventario.', premium: '👑 Es sólo para el Pase Premium.',
  verificate: 'Para comprar, verifícate en DRA.', cerrada: 'La Tienda todavía no abrió.', no_esta: '🔄 Hoy no está en la vitrina.',
  fuera_de_fecha: '⏳ Hoy no se vende: tiene su fecha.', todavia_no: '🔢 Todavía no sale a la venta.', cerrada_ed: '🔢 Esa edición ya cerró.',
  agotada: '🔢 Se agotaron.', premio: '🏅 No se vende: es el premio de una colección.', incluida: '✨ Viene gratis con su pieza.',
  aka_con_nombre: '✏️ El cambio de AKA se pide con el nombre nuevo, en la página: Tienda → Nombres.',
  todavia: 'No pude ver tu saldo: prueba de nuevo en un minuto.', no_la_tienes: 'Todavía no es tuya.', numerada: '🔢 Las ediciones se compran de a una, en la página.',
};
const PIEZA = /^[A-Z]{1,3}[0-9]{1,3}$/;
/** Con cuánto arrancó la temporada la billetera (KV `precios`, del ciclo), como `/avisos/tienda` del Worker */
async function billetera(env) {
  try {
    const cfg = JSON.parse((env.KV && (await env.KV.get('precios', { cacheTtl: 60 }))) || 'null');
    if (cfg && Number.isInteger(cfg.inicial)) return { inicial: cfg.inicial, desde: Date.parse(cfg.desde || '') || 0 };
  } catch (e) { /* sin billetera: el objeto dice «todavia» */ }
  return {};
}
const deTienda = async (env, quien, extra = {}) => Object.assign({ quien: String(quien || ''), de: await perfilDe(env, quien) }, await billetera(env), extra);
const linkTienda = () => [V.enlace('Abrir la Tienda', URL_TIENDA, '🛍️'), V.enlace('Mi inventario', TDC.URL_INVENTARIO, '🎒')];

/** El primer toque de Comprar: cuánto sale PARA TI (con tu Premium), tu saldo antes y después, y «Sí, comprar». Pura. */
export function mensajeComprar(S, id, ahora = Date.now(), img = IMG) {
  if (!S || !S.ok) return aviso(FALLO);
  if (!S.abierta && !S.ensayo) return aviso(COMPRA_NO.cerrada);
  const cat = S.cat || {}, yo = S.yo || {};
  if (!TDC.visible(cat, id)) return aviso('Esa pieza ya no está en la Tienda.');
  const p = cat.piezas[id];
  const no = (yo.inv || []).some((x) => x.p === id) ? 'ya_la_tienes' : (p.t || []).includes('prem') && !yo.prem ? 'premium'
    : TI.vendible(cat, id, ahora) || ((p.t || []).includes('num') ? 'numerada' : '');
  if (no) return aviso(COMPRA_NO[no] || 'Hoy no se vende.', no === 'numerada' ? [V.enlace('Comprarla en la página', TDC.urlVer(id), '🔢')] : linkTienda());
  const base = (cat.precios || [])[p.r] || 0;
  const pr = TDC.precioDe(cat, id, ahora);
  const precio = pr.gratis ? 0 : yo.prem ? Math.round(base * ((cat.desc || {}).prem || 1)) : base;
  // (sin la billetera el objeto manda `saldo: null`: no se inventa un 0)
  const saldo = yo.saldo === null || yo.saldo === undefined ? NaN : Number(yo.saldo);
  const im = TDC.imagenes(img, S.arte_v);
  const foto = im.hay(id) ? V.mini(im.url(id)) : null;
  const sabe = Number.isFinite(saldo);
  const alcanza = !sabe || saldo >= precio;
  const dentro = [V.seccion('### 🛒 ' + p.n + '\n' + (precio ? 'Te sale **' + miles(precio) + '** Puntos de Tienda' + (yo.prem && precio < base ? ' con tu Premium' : '') : '🎁 **Gratis** por ahora')
    + (sabe ? '\nTu saldo: **' + miles(saldo) + '**' + (alcanza ? ' → **' + miles(saldo - precio) + '**' : '') : ''), foto),
  V.T(alcanza ? '-# Lo que compras es tuyo para siempre. Si te arrepientes, la puedes deshacer en la página antes de ponértela.'
    : '❌ Te faltan **' + miles(precio - saldo) + '** Puntos de Tienda. Se ganan jugando, con las Tareas y los Drops.')];
  return V.mensaje({ efimero: true, color: BV.RAREZA_COLOR[p.r], dentro, sinVincular: true,
    filas: [alcanza ? [V.boton(precio ? 'Sí, comprar por ' + miles(precio) : 'Sí, la quiero', 'bzn:tcs:' + id, 3, { emoji: { name: '✅' } })] : [], linkTienda()] });
}
/** Lo que contesta la compra (efímero). `r`: lo del objeto. Pura. */
export function mensajeCompra(r, cat, id, img = IMG, arteV = '') {
  const x = r || {};
  if (!x.ok) return aviso(COMPRA_NO[x.error] || FALLO, linkTienda());
  const p = (cat && cat.piezas && cat.piezas[id]) || { n: 'Tu pieza', r: 0 };
  const im = TDC.imagenes(img, arteV);
  const se = TDC.SE_PRUEBA(p) || p.c === 'perfil';
  return V.mensaje({ efimero: true, color: BV.RAREZA_COLOR[p.r] || V.COLOR.verde, sinVincular: true,
    dentro: [V.seccion('### ' + D.e('check', G) + ' ¡Ya es tuya!\n**' + p.n + '**' + (x.total ? ' · pagaste ' + miles(x.total) : '')
      + (Number.isFinite(Number(x.saldo)) ? '\n-# Te quedan **' + miles(x.saldo) + '** Puntos de Tienda.' : '')
      + ((x.colecciones || []).length ? '\n🧩 ¡Completaste una colección! Su premio ya está en tu Inventario.' : ''), im.hay(id) ? V.mini(im.url(id)) : null)],
    filas: [se ? [V.boton('Ponérmela', 'bzn:tpn:' + id, 3, { emoji: { name: '✅' } })] : [], linkTienda()] });
}
/** 🛒 Primer toque: lo de quien toca (saldo, Premium, lo que tiene) del objeto, y el precio para él */
export async function comprar(env, quien, id, ahora = Date.now(), img = IMG) {
  if (!PIEZA.test(String(id || ''))) return aviso('Ese botón ya no anda.');
  if (!QUIEN.test(String(quien || ''))) return aviso('No pude saber quién eres: prueba de nuevo.');
  return mensajeComprar(await alObjeto(env, 'tienda', await deTienda(env, quien)), String(id), ahora, img);
}
/** ✅ Segundo toque: compra de verdad, por el objeto (la misma acción que la página) */
export async function comprarSi(env, quien, id, ahora = Date.now(), img = IMG) {
  if (!PIEZA.test(String(id || ''))) return aviso('Ese botón ya no anda.');
  if (!QUIEN.test(String(quien || ''))) return aviso('No pude saber quién eres: prueba de nuevo.');
  const r = await alObjeto(env, 'tienda-accion', await deTienda(env, quien, { accion: 'comprar', pieza: String(id) }));
  // el nombre y la imagen, del catálogo de quien toca (sólo si salió bien)
  const S = r && r.ok ? await alObjeto(env, 'tienda', await deTienda(env, quien)) : null;
  return mensajeCompra(r, S && S.cat, String(id), img, S && S.arte_v);
}
/** 🤍 La lista: te avisa la campana cuando entra en la vitrina o baja de precio (`deseo` de bot/tienda.js) */
export async function lista(env, quien, id, si) {
  if (!PIEZA.test(String(id || ''))) return aviso('Ese botón ya no anda.');
  if (!QUIEN.test(String(quien || ''))) return aviso('No pude saber quién eres: prueba de nuevo.');
  const r = await alObjeto(env, 'tienda-accion', await deTienda(env, quien, { accion: 'deseo', pieza: String(id), si: !!si }));
  if (!r || !r.ok) return aviso(r && r.error === 'lista_llena' ? 'Tu lista está llena: saca alguna en la página.' : COMPRA_NO[r && r.error] || FALLO, linkTienda());
  return aviso(si ? '💖 **En tu lista.** Te avisa la campana de la página cuando entre en la vitrina o baje de precio.' : '🤍 La sacaste de tu lista.',
    [V.enlace('Mi lista', URL_TIENDA, '💖')]);
}
/** ✅ Ponérmela: en su lugar (`poner` de bot/tienda.js, con la ranura de la pieza) */
export async function ponerme(env, quien, id) {
  if (!PIEZA.test(String(id || ''))) return aviso('Ese botón ya no anda.');
  if (!QUIEN.test(String(quien || ''))) return aviso('No pude saber quién eres: prueba de nuevo.');
  const S = await alObjeto(env, 'tienda', await deTienda(env, quien));
  const p = S && S.cat && S.cat.piezas && S.cat.piezas[id];
  if (!p) return aviso('Esa pieza ya no está en la Tienda.');
  const r = await alObjeto(env, 'tienda-accion', await deTienda(env, quien, { accion: 'poner', ranura: TI.ranuraDe(p), pieza: String(id) }));
  if (!r || !r.ok) return aviso(COMPRA_NO[r && r.error] || FALLO, linkTienda());
  return aviso(D.e('check', G) + ' **Te pusiste ' + p.n + '.** Se ve en la página al instante' + (p.c === 'carta' ? ', y en `/card` unos minutos después.' : '.'),
    // 🎒 (02/12/2026) el botón decía «Ver mi perfil» y abría el Inventario: ahora dice adónde va, y el Inventario abre en
    // «De la Tienda», donde está lo que te pusiste (antes sólo mostraba los efectos de carta)
    [V.enlace('Mi inventario', TDC.URL_INVENTARIO, '🎒')]);
}

// ═══ 💰 mis Puntos de Tienda y 👤 mi perfil (28/11/2026, Dlx: «agrega un botón de mis puntos de tienda, mis cartas, mi
// perfil», en la vitrina del canal de la Tienda). Sólo a quien toca. «Mis cartas» es `bzn:card` (la de `/card`)
/** Tu saldo, del mismo lugar que la Tienda (con la billetera de la temporada). Pura sobre lo del objeto. */
export function mensajePuntos(S) {
  if (!S || !S.ok) return aviso(FALLO);
  const yo = S.yo || {};
  if (yo.saldo === null || yo.saldo === undefined) return aviso('No pude ver tu saldo: prueba de nuevo en un minuto.', linkTienda());
  const lista = (yo.deseos || []).length;
  return V.mensaje({ efimero: true, color: V.COLOR.amar, sinVincular: true, dentro: [V.T('### 💰 Tus Puntos de Tienda\nTienes **' + miles(yo.saldo) + '** Puntos de Tienda.'
    + (yo.prem ? '\n👑 Con tu Premium, todo te sale más barato.' : '')
    + (lista ? '\n💖 Tienes ' + lista + (lista === 1 ? ' pieza' : ' piezas') + ' en tu lista.' : '')
    + '\n-# Se ganan jugando eventos, con las Tareas del Pase, los Drops y los regalos de la vitrina.')],
  filas: [linkTienda()] });
}
export async function puntos(env, quien) {
  if (!QUIEN.test(String(quien || ''))) return aviso('No pude saber quién eres: prueba de nuevo.');
  return mensajePuntos(await alObjeto(env, 'tienda', await deTienda(env, quien)));
}
/** Tu perfil de la Liga: el link a tu página (tu clave de `d:`); sin perfil, cómo tenerlo. Pura. */
export function mensajePerfil(clave) {
  if (!clave) {
    return V.mensaje({ efimero: true, dentro: [V.T('👤 Todavía no tienes perfil en la Liga: verifícate y juega tu primer evento.')],
      filas: [[V.BOTON_VINCULAR]] });
  }
  return V.mensaje({ efimero: true, color: V.COLOR.verde, sinVincular: true, dentro: [V.T('### 👤 Tu perfil\nTus cartas, tus números, tus insignias y lo que te pusiste.')],
    filas: [[V.enlace('Ver mi perfil', V.urlPerfilWeb(clave), '👤'), V.enlace('Mi inventario', TDC.URL_INVENTARIO, '🎒')]] });
}
export async function perfil(env, quien) {
  if (!QUIEN.test(String(quien || ''))) return aviso('No pude saber quién eres: prueba de nuevo.');
  return mensajePerfil(await perfilDe(env, quien));
}

// ═══ 🃏 mi tarjeta ═════════════════════════════════════════════════════════════════════════════════════════════════
/** Tu carta como la de `/card` (`H.tarjeta(id)` del Worker: sus componentes, o `null` sin carta), sólo para ti */
export async function tarjeta(H, quien) {
  if (!H || typeof H.tarjeta !== 'function') return aviso(FALLO);
  let comps = null;
  try { comps = await H.tarjeta(String(quien || '')); } catch (e) { return aviso(FALLO); }
  if (!comps || !comps.length) {
    return V.mensaje({ efimero: true, dentro: [V.T('🃏 Todavía no tienes tarjeta. Se consiguen en dos pasos: verifícate en DRA (sale la '
      + 'de **Servidor**) y llega al nivel 1 del Pase (sale la de **Temporada**).')],
    filas: [[V.BOTON_VINCULAR, V.enlace('Ver las tarjetas', URL_TARJETAS, '🃏')]] });
  }
  return { flags: V.V2 | V.EFIMERO, components: comps, allowed_mentions: { parse: [] } };
}

// ═══ ⭐ la nota de un evento («Ponle nota», el menú de cada aviso de calificar: bot/buzon_vista.js `menuNota()`) ═══════
//: lo que contesta el objeto (`calificar()` de bot/avisos.js, la MISMA ruta que la página) cuando no se puede
export const NOTA_NO = {
  cerrado: 'Ese evento ya cerró: se califica hasta 3 días después de jugarlo.',
  no_jugaste: 'Sólo le ponen nota los que jugaron ese evento.',
};
/** Lo que se contesta después de calificar (efímero). `r`: lo del objeto; `nota`: 1 a 5. Pura. */
export function mensajeNota(r, nota) {
  const x = r || {};
  if (!x.ok) return aviso(NOTA_NO[x.error] || FALLO);
  const n = Math.max(1, Math.min(5, Number(x.nota || nota) || 1));
  const estrellas = '★'.repeat(n) + '☆'.repeat(5 - n);
  return V.mensaje({ efimero: true, color: V.COLOR.amar, filas: x.drop ? [[V.boton('Abrir mis drops', 'dd:mis', 2, { emoji: { name: '🐉' } })]] : [],
    dentro: [V.T('### ' + D.e('estrella', G) + ' Le pusiste ' + n + ' de 5\n`' + estrellas + '` ' + D.suave(BV.NOTAS[n - 1]) + '\n'
      + (x.drop ? D.punto(D.fuerte('Te llevas un Drop') + ': ya está en tu Inventario para abrir.', { g: G, emoji: '🐉' })
        : '-# Cambiaste tu nota. El Drop se da una vez por evento, y ése ya lo tienes.'))] });
}
/** ⭐ Califica el evento `ev` con `nota` para `quien`: la misma ruta del objeto que usa la página (`/calificar`) */
export async function calificar(env, quien, ev, nota) {
  if (!QUIEN.test(String(quien || ''))) return aviso('No pude saber quién eres: prueba de nuevo.');
  const n = Number(nota);
  if (!/^\d{1,7}$/.test(String(ev || '')) || !Number.isInteger(n) || n < 1 || n > 5) return aviso('Ese menú ya no anda.');
  return mensajeNota(await alObjeto(env, 'calificar', { quien: String(quien), ev: String(ev), nota: n }), n);
}

// ═══ el Worker ═════════════════════════════════════════════════════════════════════════════════════════════════════
/** El trabajo de cada botón: una promesa del mensaje a mostrar. `H`: lo del Worker (`tarjeta`). */
export function trabajo(accion, i, env, H, ahora) {
  const quien = String((i.member && i.member.user && i.member.user.id) || (i.user && i.user.id) || '');
  if (accion === 'drop') return reclamarDrop(env, quien, ahora);
  if (accion === 'vit') return vitrina(env, quien, ahora);
  if (accion === 'card') return tarjeta(H, quien);
  if (accion === 'pz') return deCerca(env, quien, ((i.data && i.data.values) || [])[0], ahora);
  // 🛒 los botones de cada pieza del canal de la Tienda (`botonesPieza()` de bot/tienda_dc.js): `bzn:<acción>:<pieza>[:<sí>]`
  const cid = String((i.data && i.data.custom_id) || '').split(':');
  if (accion === 'tc') return comprar(env, quien, cid[2], ahora);
  if (accion === 'tcs') return comprarSi(env, quien, cid[2], ahora);
  if (accion === 'tm') return deCerca(env, quien, cid[2], ahora);
  if (accion === 'tl') return lista(env, quien, cid[2], cid[3] === '1');
  if (accion === 'tpn') return ponerme(env, quien, cid[2]);
  if (accion === 'pts') return puntos(env, quien);
  if (accion === 'perfil') return perfil(env, quien);
  if (accion === 'nota') return calificar(env, quien, String((i.data && i.data.custom_id) || '').split(':')[2], ((i.data && i.data.values) || [])[0]);
  return Promise.resolve(aviso('Ese botón ya no anda.'));
}

/**
 * `bzn:drop` · `bzn:vit` · `bzn:card`. Con `H.pensando` (el `pensandoYEditar()` del Worker): «un momento» ya y el mensaje
 * cuando el objeto conteste. Sin él (las pruebas): «ya va» (tipo 6) y el mensaje aparte, por el webhook de la interacción.
 */
export function botonWorker(i, env, ctx, H = {}) {
  const accion = String(((i.data && i.data.custom_id) || '').split(':')[1] || '');
  const t = () => trabajo(accion, i, env, H, Date.now()).catch(() => aviso(FALLO));
  if (H && typeof H.pensando === 'function') return H.pensando(t);
  const seguir = (async () => {
    const data = await t();
    await fetch(`https://discord.com/api/v10/webhooks/${i.application_id}/${i.token}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data),
    }).catch(() => {});
  })();
  if (ctx && ctx.waitUntil) ctx.waitUntil(seguir); else seguir.catch(() => {});
  return new Response(JSON.stringify({ type: 6 }), { headers: { 'content-type': 'application/json' } });
}
