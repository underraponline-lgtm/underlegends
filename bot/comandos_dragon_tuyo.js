// 🐉 LO TUYO EN EL ESTILO DEL DRAGÓN (27/12/2026): `/drops`, `/billetera`, `/inventario` y `/equipar`. Dlx vio los dibujos y dijo
// «Sí, me gustan». Funciones puras: el Worker lee y pasa los datos. Los botones llevan los mismos `custom_id` de siempre
// (`dd:`, `eq:`, `mw:yo`); lo que pasa al abrir un Drop (`dt:`, los GIF) sigue en `pantallaDrop()` de worker.js.
//
// ⚠️ El título de cada mensaje es una imagen fija: los números van en el texto.
import * as V from './vista.js';
import * as DR from './dragon.js';

export const COLOR = { drops: 0x7A2CFF, billetera: 0xE7B622, inventario: 0xF0900C };
const WEB = V.PAGINAS + '/freestyle-rap';
const URL = { drops: WEB + '/?drops=1', tienda: WEB + '/tienda', inventario: WEB + '/inventario' };
const VERDE = 3, AZUL = 1, GRIS = 2;
//: cuántos lugares entran como fila: cada una son tres piezas y el tope son 40
export const FILAS = 9;
//: `[ícono, título (hasta 15 letras), dónde se ve]`, en el orden de siempre. Las claves son las de `RANURAS` (tienda.js)
export const LUGARES = {
  aro: ['mira_a', 'Aro', ''], deco: ['corazon_m', 'Decoración', ''], nom: ['ev', 'Nombre', ''],
  carta: ['cartas_m', 'Temporada', 'El efecto de esa tarjeta'], 'carta-comp': ['cartas_m', 'Competitiva', 'El efecto de esa tarjeta'],
  'carta-sv': ['cartas_m', 'Servidor', 'El efecto de esa tarjeta'], 'carta-pais': ['cartas_m', 'País', 'El efecto de esa tarjeta'],
  perfil: ['gafete', 'Perfil', ''],
  fp: ['estrella_b', 'Fondo: perfil', ''], fv: ['estrella_b', 'Fondo: Inicio', 'Tu VS en la página'],
  fe: ['estrella_b', 'Fondo: tarjeta', 'El escenario de tu tarjeta'], fd: ['estrella_b', 'Fondo: Discord', 'Tu VS en Discord'],
  ff: ['estrella_b', 'Fondo: ficha', ''], fr: ['estrella_b', 'Fondo: ranking', 'Tu fila del ranking'],
};

const miles = (v) => String(Math.round(v || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const plural = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);
const limpio = (s) => String(s == null ? '' : s).replace(/[`*_~|<>@]/g, '').trim();
/** El panel, sólo para quien lo pidió. `recordarDrops()` lo manda como mensaje nuevo: sin el flag saldría público */
const mio = (color, piezas) => Object.assign(DR.panel(color, piezas), { flags: V.V2 | V.EFIMERO });
const vincular = () => V.enlace(V.TXT_VINCULAR, V.URL_VINCULAR, '🔗');
const conMerito = (x) => /merito/.test(String(x.origen || ''));

/**
 * `/drops`. `cerrados`: `[{t: 'drop'|'star'|'nido'|'cofre', origen}]`; `miembro` false = no es de DRA, y lo ganado compitiendo no
 * se le abre; `did`: de quién son los botones. Pura
 */
export function dropsMsg({ cerrados, miembro, did }) {
  const cs = cerrados || [], traba = miembro === false;
  if (!cs.length) {
    return mio(COLOR.drops, [DR.im('p_drops', 'Tus drops'), DR.titulo('drops_vacio', 'Gana tu próximo drop'),
      V.T('**No tienes drops para abrir.** Se ganan con la barra del día en la página, compitiendo y ganando eventos.'),
      V.fila(V.enlace('Abrir la página', URL.drops)), DR.im('c_drops')]);
  }
  const n = (t) => cs.filter((x) => x.t === t).length;
  const puede = (t) => cs.some((x) => x.t === t && !(traba && conMerito(x)));
  const nD = n('drop'), nS = n('star'), nN = n('nido'), nC = n('cofre');
  const presos = traba ? cs.filter(conMerito).length : 0, listos = cs.length - presos;
  // 🔒 nada que abrir, ni acá ni en la página: el único camino es vincularse
  const nada = !puede('drop') && !puede('star') && !nN && !nC;
  const abrir = (t, k, emoji) => (puede(t) ? DR.bot(emoji, k > 1 ? 'Abrir uno' : 'Abrir', 'dd:' + t + ':x:' + did, VERDE) : null);
  const enPagina = () => V.enlace('Abrir', URL.drops);
  return mio(COLOR.drops, [DR.im('p_drops', 'Tus drops'), listos ? DR.titulo('drops', 'Tienes drops para abrir') : DR.titulo('drops_espera', 'Tus drops te esperan'),
    V.T(listos ? 'Tienes **' + listos + '** para abrir.' : 'Tienes **' + plural(cs.length, 'drop', 'drops') + '** esperándote.'),
    nD ? DR.fila('huevo_m', 'Drop × ' + nD, 'De **Maqueta** a **Micrófono de Oro**', abrir('drop', nD, '🐣')) : null,
    nS ? DR.fila('estrella_b', 'Star × ' + nS, 'La escama azul: desde **Vinilo**', abrir('star', nS, '⭐')) : null,
    nN ? DR.fila('casa_a', 'Nido × ' + nN, 'Se abre **en la página**, con su animación', enPagina()) : null,
    nC ? DR.fila('copa_d', 'Cofre × ' + nC, 'Se abre **en la página**, con su animación', enPagina()) : null,
    presos ? V.T('🔒 ' + (presos === cs.length ? (presos === 1 ? 'Lo' : 'Los') : presos === 1 ? 'Uno lo' : presos + ' los')
      + ' ganaste compitiendo: se ' + (presos === 1 ? 'abre' : 'abren')
      + ' siendo **Miembro de DRA**. Vincula tu cuenta con **`/vincular`** y ' + (presos === 1 ? 'queda listo.' : 'quedan listos.')) : null,
    V.fila(nada ? null : V.enlace('Abrir en la página', URL.drops), presos ? vincular() : null), DR.im('c_drops')]);
}

/**
 * `/billetera`. `cobrado`: lo ganado cazando; `enJuego` y `cabezas`: lo puesto en cabezas que siguen sueltas; `drops`: cuántos
 * tiene cerrados, o `null` si no se pudo leer. Pura
 */
export function billeteraMsg({ saldo, cobrado, enJuego, cabezas, drops, nombre, did }) {
  const nom = limpio(nombre);
  return mio(COLOR.billetera, [DR.im('p_billetera', 'Tus puntos'), DR.titulo('billetera', 'Tus Puntos de Tienda'),
    V.T('# ' + miles(saldo) + ' Puntos\n' + (nom ? 'La billetera de **' + nom + '**.' : 'Tu billetera.')),
    DR.fila('moneda_a', 'Gástalos', 'La vitrina cambia **todos los días** a las 12 AM ET', V.enlace('Tienda', URL.tienda)),
    DR.fila('mira_m', 'Cazando', 'Ganaste **' + miles(cobrado) + '** esta temporada'
      + (cabezas ? '\nEn juego: **' + miles(enJuego) + '** en ' + plural(cabezas, 'cabeza', 'cabezas') + '. Si nadie las caza, vuelven' : ''),
    DR.bot('🎯', 'Most Wanted', 'mw:yo', AZUL)),
    DR.fila('huevo_p', 'Tus drops', drops ? 'Tienes **' + drops + '** sin abrir' : drops === 0 ? 'No te queda ninguno sin abrir' : 'Ábrelos aquí mismo',
      DR.bot('🐣', 'Ver', 'dd:mis:x:' + did, GRIS)),
    V.T('Se ganan compitiendo, entrando cada día, con el Pase, cazando y con los Dragón Drops.'), DR.im('c_billetera')]);
}

/** Lo de la Tienda ordenado por lugar: `{lugares: ['aro'…], de: {aro: [{id, n}]}}`. `ranuraDe`: la de tienda.js. Pura */
export function porLugar(inv, piezas, ranuraDe) {
  const de = {}, P = piezas || {}, vistas = new Set();
  for (const x of inv || []) {
    if (!x || !P[x.p] || vistas.has(x.p)) continue;
    vistas.add(x.p);
    const r = ranuraDe(P[x.p]);
    (de[r] = de[r] || []).push({ id: x.p, n: String(P[x.p].n || x.p) });
  }
  return { de, lugares: Object.keys(LUGARES).filter((r) => de[r]).concat(Object.keys(de).filter((r) => !LUGARES[r])) };
}
const puestoEn = (d, r) => (d.de[r] || []).find((x) => x.id === (d.puesto || {})[r]) || null;
const dice = (d, r) => {
  const p = puestoEn(d, r), donde = LUGARES[r][2], n = (d.de[r] || []).length;
  return (donde ? donde + ' · t' : 'T') + 'ienes **' + n + '**' + (p ? '\nPuesto: **' + limpio(p.n) + '**' : ', sin poner');
};
/** Las filas de esos lugares, y un renglón con los que no entraron o no tienen menú. «Poner», corto: en celular uno más largo parte el título */
function filasLugares(d, rs, did, tope) {
  const conMenu = rs.filter((r) => LUGARES[r]), van = conMenu.slice(0, tope), resto = rs.filter((r) => !van.includes(r));
  return van.map((r) => {
    const p = puestoEn(d, r);
    return DR.fila(LUGARES[r][0], LUGARES[r][1], dice(d, r), DR.bot(p ? '🎽' : '✨', p ? 'Cambiar' : 'Poner', 'eq:' + r + ':ver:' + did, p ? GRIS : VERDE));
  }).concat(resto.length ? [V.T('Y también: ' + resto.map((r) => (LUGARES[r] ? LUGARES[r][1] : limpio(r)) + ' (' + d.de[r].length + ')').join(' · ')
    + '.' + (resto.some((r) => LUGARES[r]) ? ' Usa **`/equipar`** para cambiarlos.' : ''))] : []);
}
const sinVincular = (saldo) => 'Tienes **' + miles(saldo) + '** Puntos de Tienda. Para gastarlos, primero vincula tu cuenta con **`/vincular`**.';
//: lo de la Tienda, abajo de todo: sin vincular no le vende nada, así que en su lugar va vincularse
const pie = (d, conInventario) => V.fila(conInventario ? V.enlace('Tu Inventario', URL.inventario) : null,
  d.vinculado === false ? vincular() : V.enlace('Ir a la Tienda', URL.tienda));

/**
 * `/inventario`. `d`: `porLugar()` más `{puesto: {lugar: pieza}, saldo, vinculado, titulos: ['…'], did}`. `titulos`: los TAG que
 * ganó; se ponen en la página, así que su botón es un link. Pura
 */
export function inventarioMsg(d) {
  const T = (d.titulos || []).map(limpio).filter(Boolean), n = d.lugares.reduce((a, r) => a + d.de[r].length, 0);
  const tits = T.length ? DR.fila('org', 'TAG · ' + T.length, T.slice(0, 3).map((t) => '«' + t.slice(0, 30) + '»').join(' · ')
    + (T.length > 3 ? ' y ' + (T.length - 3) + ' más' : '') + '\nSe ponen **en la página**', V.enlace('Poner', URL.inventario)) : null;
  if (!n) {
    return mio(COLOR.inventario, [DR.im('p_inventario', 'Lo que es tuyo'), DR.titulo('inventario_vacio', 'Estrena tu primera pieza'),
      V.T('**Todavía no tienes nada de la Tienda.** ' + (d.vinculado === false ? sinVincular(d.saldo) : 'Tienes **' + miles(d.saldo) + '** Puntos para estrenar.')),
      tits, pie(d, false), DR.im('c_inventario')]);
  }
  return mio(COLOR.inventario, [DR.im('p_inventario', 'Lo que es tuyo'), DR.titulo('inventario', 'Póntelo cuando quieras'),
    V.T('Tienes **' + plural(n, 'pieza', 'piezas') + '** de la Tienda' + (d.vinculado === false ? '. ' + sinVincular(d.saldo) : ' y te quedan **' + miles(d.saldo) + '** Puntos.')),
    ...filasLugares(d, d.lugares, d.did, FILAS), tits, pie(d, true), DR.im('c_inventario')]);
}

/** El menú de un lugar: hasta 24 piezas (la puesta, siempre) y «Quitar». Pura */
export function menuLugar(d, r) {
  const xs = d.de[r] || [], p = puestoEn(d, r);
  const van = p && xs.indexOf(p) > 23 ? [p].concat(xs.filter((x) => x !== p).slice(0, 23)) : xs.slice(0, 24);
  const options = van.map((x) => ({ label: x.n.slice(0, 100), value: x.id, default: x === p }));
  if ((d.puesto || {})[r]) options.push({ label: 'Quitar lo que tengo puesto', value: '-' });
  return { type: 1, components: [{ type: 3, custom_id: 'eq:' + r + ':x:' + d.did, placeholder: 'Elige qué ponerte', options }] };
}

/**
 * `/equipar`: el mismo panel, parado en `r`, con su menú; abajo, los otros lugares. `nota`: lo que pasó con lo que acaba de
 * elegir. `d`, como en `inventarioMsg()` (sin `titulos`). Pura
 */
export function equiparMsg(d, r, nota) {
  const [ico, tit, donde] = LUGARES[r], mias = d.de[r] || [];
  const cab = '## ' + DR.ico(ico) + tit + '\n' + (mias.length ? dice(d, r)
    : (donde ? donde + '. ' : '') + '**Todavía no tienes nada para ponerte aquí.**' + (d.vinculado === false ? '\n' + sinVincular(d.saldo) : ''));
  return mio(COLOR.inventario, [DR.im('p_inventario', 'Lo que es tuyo'), DR.titulo('inventario', 'Póntelo cuando quieras'),
    nota ? V.T(String(nota).slice(0, 600)) : null, V.T(cab), mias.length ? menuLugar(d, r) : null,
    mias.length > 24 ? V.T('Aquí entran 24: el resto está en tu Inventario de la página.') : null,
    // las mismas filas que `/inventario` menos la elegida: así de una pantalla se pasa a la otra sin perderse
    ...filasLugares(d, d.lugares.filter((x) => x !== r), d.did, FILAS - 1), pie(d, d.lugares.length > 0), DR.im('c_inventario')]);
}
