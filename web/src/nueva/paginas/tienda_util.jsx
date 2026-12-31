// Lo que comparten las partes de la Tienda y del Pase en la página nueva: el pedido de la Tienda, su arte, las cuentas de
// precio, los nombres de las rarezas y la fila de puertas de arriba (Tienda, Pase Rapero, Misiones, Drops, Inventario).
//
// ⚠️ LA PLATA LA MANEJA EL SERVIDOR. Acá sólo se pide (`/api/avisos/tienda`) y se manda la acción
// (`/api/avisos/tienda-accion`); el precio, el descuento y si se puede los decide él y la página los enseña.
// Copiado de hoy porque no está exportado (si cambia allá, cambia acá): `useTiendaNueva()` de web/src/tienda2.jsx y
// `useArte()`, `precioIt()`, `precioCol()`, `fueraNav()`, `compraDe()`, `quedan()` y `regalosHoy()` de web/src/tienda3.jsx.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import { DUENO, num } from '../../liga.js';
import { useModsEstado } from '../../mods.js';
import { verComo } from '../../mods_vistas.js';
import { RZ } from '../../tienda_rz.js';
import { CARTA_FX_N, cartaDeFx, ranuraDe } from '../../puesto.js';
import { FOTO_MUERTA, avatar, nombre, vista } from '../../tienda_vista.js';

const QUIETA_MS = 5 * 60000;

export const W = typeof window !== 'undefined' ? window : {};

/** Las rarezas, de la más común a la más rara. El color sale de la lista de hoy (`tienda_rz.js`), en el mismo orden */
export const RAREZAS = ['Común', 'Raro', 'Épico', 'Mítico', 'Legendario', 'Dragón'];
export const rareza = (r) => RAREZAS[r] || RAREZAS[0];
export const colorRz = (r) => (RZ[r] || RZ[0])[1];
export const rzTexto = (r) => 'Rareza ' + rareza(r) + ', ' + ((r || 0) + 1) + ' de ' + RAREZAS.length;

export const pts = (n) => num(Math.max(0, Math.round(Number(n) || 0)));
export const pl = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios || uno + 's');

// ⚠️ También lo usan el Pase, los Drops y el Inventario: hasta el 31/12/2026 pedía la «t» y los tres te devolvían a la Tienda
export { entrar } from '../entrar.js';

// ── las piezas ──
const FONDOS = ['fp', 'fv', 'fe', 'fd', 'ff', 'fr'];
export const esFondo = (c) => FONDOS.indexOf(c) >= 0;
export const tiene = (p, x) => !!p && (p.t || []).indexOf(x) >= 0;
const enVentana = (w, t) => !!w && t >= w.desde && t < w.hasta;
/** Si la pieza está fuera de su fecha de venta, la ventana que se le pasó; si se vende, `null` */
export function fueraNav(c, id, t) {
  const p = c.piezas[id];
  if (!p) return null;
  if (c.gratis && c.gratis[id] && !enVentana(c.gratis[id], t)) return c.gratis[id];
  if (tiene(p, 'nav') && c.navidad && !enVentana(c.navidad, t)) return c.navidad;
  if (p.hasta && t >= p.hasta) return { desde: 0, hasta: p.hasta };
  return null;
}
export const esGratis = (c, id, t) => !!(c.gratis && enVentana(c.gratis[id], t));
/** Lo que cuesta hoy una pieza para quien mira (el servidor cobra lo suyo: esto es para enseñarlo antes) */
export function precioIt(S, id) {
  const c = S.cat, p = c.piezas[id];
  if (!p) return 0;
  if (esGratis(c, id, Date.now())) return 0;
  const base = c.precios[p.r];
  return S.yo && S.yo.prem && !tiene(p, 'num') ? Math.round(base * c.desc.prem) : base;
}
/** Una colección para quien mira: las que le faltan, lo que salen sueltas y lo que sale junta */
export function precioCol(S, col, set) {
  const c = S.cat, j = c.colecciones[col];
  const falta = j.piezas.filter((x) => !set.has(x));
  const de = (xs) => xs.reduce((a, x) => a + c.precios[c.piezas[x].r], 0);
  const d = S.yo && S.yo.prem ? c.desc.col_prem : c.desc.col;
  const suma = de(falta);
  return { falta, suma, todas: de(j.piezas), desc: d, p: Math.round(suma * d / 100) * 100 };
}
export const menos = (d) => Math.round((1 - d) * 100) + ' %';
/** Se puede sumar a tu combinación: no es tuya, se vende hoy, no es numerada ni el AKA, y si es de Premium, lo tienes */
export function seCombina(S, id, t, tengo) {
  const p = S.cat.piezas[id];
  if (!p || S.anon || tengo.has(id) || p.c === 'serv' || !sePone(p)) return false;
  const base = compraDe(S, id), b = S.cat.piezas[base];
  if (['pronto', 'num', 'col', 'rot'].some((x) => tiene(b, x)) || (tiene(b, 'prem') && !S.yo.prem) || fueraNav(S.cat, base, t)) return false;
  return base === id ? !tiene(p, 'inc') : true;
}
/**
 * Lo que sale tu combinación: `{ lineas: [[id, precio]], rebajas: [[nombre de la colección, cuánto baja]], total }`. Si con
 * ella completas una colección, esas piezas salen al precio de la colección, como cobra el servidor (`comprar-puesto`)
 */
export function totalCombo(S, ids, tengo) {
  const c = S.cat;
  const bases = [...new Set(ids.map((id) => compraDe(S, id)))].filter((x) => !tengo.has(x));
  const lineas = ids.map((id) => { const b = compraDe(S, id); return [id, tengo.has(b) ? 0 : precioIt(S, b)]; });
  let total = lineas.reduce((a, l) => a + l[1], 0);
  const rebajas = [];
  let sueltas = bases.slice();
  Object.keys(c.colecciones || {}).forEach((cid) => {
    const j = c.colecciones[cid];
    if (!j.piezas.every((x) => tengo.has(x) || bases.indexOf(x) >= 0) || !j.piezas.some((x) => sueltas.indexOf(x) >= 0)) return;
    const r = precioCol(S, cid, tengo);
    const baja = r.falta.reduce((a, x) => a + precioIt(S, x), 0) - r.p;
    if (baja > 0) { rebajas.push([j.n, baja]); total -= baja; }
    sueltas = sueltas.filter((x) => j.piezas.indexOf(x) < 0);
  });
  return { lineas, rebajas, total };
}
/** Lo que se compra para tener `id`: su pieza si es una versión que viene con ella, y si no, ella misma */
export const compraDe = (S, id) => { const p = S.cat.piezas[id]; return p && p.g && tiene(p, 'inc') && S.cat.piezas[p.g] ? p.g : id; };
/** Las copias de una edición numerada que quedan a la venta (la número 1 es del campeón) */
export function quedan(S, id) {
  const e = (S.cat.ediciones || {})[id];
  return e ? Math.max(0, e.copias - 1 - (e.duenos || []).filter((x) => x[0] >= 2).length) : 0;
}
/** Se vende hoy, suelta y a cualquiera: ni Premium, ni numerada, ni versión incluida, ni premio de colección, ni lo que sólo pasa por las sorpresas */
export function seVende(S, id, t) {
  const p = S.cat.piezas[id];
  return !!p && p.c !== 'serv' && !['pronto', 'inc', 'num', 'prem', 'col', 'rot'].some((x) => tiene(p, x)) && !fueraNav(S.cat, id, t);
}
export const sePone = (p) => !!p && (['aro', 'deco', 'nom', 'carta', 'perfil'].indexOf(p.c) >= 0 || esFondo(p.c));

const DONDE = { aro: 'Alrededor de tu foto, en toda la página', deco: 'Encima de tu foto, en toda la página', nom: 'En tu nombre, en toda la página',
  perfil: 'En tu perfil', serv: 'Tu nombre en toda la Liga', fp: 'La portada de tu perfil', fv: 'Tu mitad del versus', fe: 'El escenario de tu tarjeta',
  fd: 'Tu mitad del versus en vivo', ff: 'Tu ficha', fr: 'Tu fila del ranking' };
const DONDE_C = { aro: 'Tu foto', deco: 'Tu foto', nom: 'Tu nombre', perfil: 'Tu perfil', fp: 'Tu portada', fv: 'El versus', fe: 'El escenario', fd: 'El versus en vivo', ff: 'Tu ficha', fr: 'Tu fila' };
/** Dónde se ve una pieza, en una frase («En tu tarjeta de Temporada») o corto («Tu tarjeta») */
export function donde(p, corto) {
  if (!p) return '';
  if (p.c === 'carta') return corto ? 'Tu tarjeta' : 'En tu tarjeta ' + (cartaDeFx(p) === 'competitivo' ? 'del Competitivo' : 'de ' + CARTA_FX_N[cartaDeFx(p)]);
  return (corto ? DONDE_C[p.c] : DONDE[p.c]) || '';
}

/** Dónde se ve: las seis puertas del catálogo, cada una con sus partes */
export const LUGARES = [
  ['carta', 'Tu tarjeta', (p) => p.c === 'carta', (p) => CARTA_FX_N[cartaDeFx(p)]],
  ['nom', 'Tu nombre', (p) => p.c === 'nom', null],
  ['foto', 'Tu foto', (p) => p.c === 'aro' || p.c === 'deco', (p) => (p.c === 'aro' ? 'Aros' : 'Encima')],
  ['perfil', 'Tu perfil', (p) => p.c === 'perfil' || p.c === 'fp' || p.c === 'ff', (p) => (p.c === 'fp' ? 'Portada' : p.c === 'ff' ? 'Ficha' : 'Perfil')],
  ['bat', 'Tus batallas', (p) => p.c === 'fv' || p.c === 'fe' || p.c === 'fd', (p) => (p.c === 'fe' ? 'Escenario' : p.c === 'fd' ? 'En vivo' : 'Versus')],
  ['rk', 'Ranking y chat', (p) => p.c === 'fr', null],
];

/** El dibujo de una pieza con lo tuyo (tu foto, tu nombre, tu tarjeta), como HTML: sale de los moldes que manda el servidor */
export function arteDe(X, S, id) {
  const p = S.cat.piezas[id];
  if (!X || !p) return '';
  const c = p.c;
  return c === 'aro' ? avatar(X, id, null) : c === 'deco' ? avatar(X, null, id) : c === 'nom' ? nombre(X, id) : vista(X, id);
}
/** La caja donde va ese dibujo. `ref` no hace falta: las fotos que no cargan se cambian por su inicial en `useFotosVivas()` */
export function Arte({ X, S, id, className }) {
  const p = S.cat.piezas[id];
  if (!X || !p) return <span className={'td-v td-v-sin' + (className ? ' ' + className : '')} aria-hidden="true" />;
  return <span className={'td-v td-v-' + (esFondo(p.c) ? 'fondo' : p.c) + (className ? ' ' + className : '')} aria-hidden="true" style={{ '--td-n': Math.max(4, [...String(X.crudo || '')].length) }} dangerouslySetInnerHTML={{ __html: arteDe(X, S, id) }} />;
}
/** Dentro de `ref`, una foto o una tarjeta que no carga se cambia por su respaldo (`data-ini`), como hace la Tienda de hoy */
export function useFotosVivas(ref) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const cambia = (t) => {
      if (!t || t.tagName !== 'IMG' || !t.dataset || !t.dataset.ini || (t.getAttribute('src') || '').indexOf('data:') === 0) return;
      FOTO_MUERTA.add(t.getAttribute('src'));
      t.setAttribute('src', t.dataset.ini);
    };
    const f = (e) => cambia(e.target);
    el.addEventListener('error', f, true);
    el.querySelectorAll('img[data-ini]').forEach((i) => { if (i.complete && !i.naturalWidth) cambia(i); });
    return () => el.removeEventListener('error', f, true);
  });
}

// ── el pedido ──
export const YO_VACIO = { saldo: 0, prem: false, jugo: false, verificado: false, inv: [], puesto: {}, deseos: [], deseo_publico: false,
  colecciones: {}, numeros: {}, regalos_quedan: 0, regalos: [] };
const postAnon = (ruta) => fetch(ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"anon":1}' }).then((r) => r.json());
// lo último que contestó, para volver a entrar sin «Cargando»: se ve al instante y se refresca atrás
let ULTIMA = { id: null, t: 0, S: null }, VIENE = null;    // `VIENE`: `{id, p}`, el pedido que ya salió, para no hacerlo dos veces
const armada = (j) => (j.yo ? Object.assign({}, j, { yo: Object.assign({}, YO_VACIO, j.yo) }) : Object.assign({}, j, { yo: YO_VACIO, anon: true }));
/** Lo que falta para dibujar la Tienda entera (los datos y el arte): una promesa, o `null` si ya está todo. Se pide mientras se va la otra página */
export function faltaTienda(dc) {
  const id = (dc && dc.id) || '';
  if (ULTIMA.id === id) return leerArte() ? null : bajaArte(!!ULTIMA.S.anon).catch(() => null);
  const con = dc && typeof W.conCuenta === 'function';
  if (!VIENE || VIENE.id !== id) {
    const p = (con ? W.conCuenta('/api/avisos/tienda', {}) : postAnon('/api/avisos/tienda')).then((j) => { if (j && j.ok) ULTIMA = { id, t: Date.now(), S: armada(j) }; })
      .catch(() => null).then(() => { VIENE = null; });
    VIENE = { id, p };
  }
  return Promise.all([VIENE.p, leerArte() ? null : bajaArte(!con)]).catch(() => null);
}
/**
 * La Tienda de quien mira: `[S, pedir, reintentar]`. `S`: `null` mientras llega, `{ ok: false }` si no se pudo, y si no lo
 * que contesta el servidor (`{ ok, abierta, cat, yo, arte_v }`; sin cuenta, `yo` vacío y `anon`). Un refresco que falla
 * deja lo último bueno de la misma persona. Con la sesión vencida (401, y sólo 401) se ve como sin cuenta, y no se insiste.
 */
export function useTienda(dc) {
  const id = (dc && dc.id) || '';
  const [S, setS] = useState(() => (ULTIMA.id === id ? ULTIMA.S : null));
  const de = useRef(ULTIMA.id === id ? id : null), n = useRef(0), ya = useRef(0), vencida = useRef(false);
  const pedir = useCallback(() => {
    const este = ++n.current;
    const falla = () => { if (este >= ya.current) setS((prev) => (prev && prev.ok && de.current === id ? prev : { ok: false })); };
    const listo = (j) => {
      if (este < ya.current) return;
      if (!(j && j.ok)) { falla(); return; }
      ya.current = este; de.current = id;
      const x = armada(j);
      ULTIMA = { id, t: Date.now(), S: x };
      setS(x);
    };
    const anon = () => postAnon('/api/avisos/tienda').then(listo).catch(falla);
    if (!dc || typeof W.conCuenta !== 'function') return anon();
    return W.conCuenta('/api/avisos/tienda', {}).then((j) => {
      if (j && j.ok) { vencida.current = false; listo(j); return undefined; }
      // sólo un 401 es «sin cuenta»: ahí se ve como quien no entró. Cualquier otro fallo (503, sin red) deja lo que se ve
      // y, si no había nada, ofrece «Probar de nuevo»
      if (j && j.status === 401) { vencida.current = true; if (!(de.current === id && ya.current)) return anon(); }
      falla();
      return undefined;
    }).catch(falla);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const falta = () => ULTIMA.id !== id || Date.now() - ULTIMA.t > 4000;
    let vivo = true;
    const usa = () => { if (!vivo) return; if (falta()) pedir(); else { de.current = id; setS(ULTIMA.S); } };
    if (VIENE && VIENE.id === id) VIENE.p.then(usa); else usa();
    return () => { vivo = false; };
  }, [pedir]); // eslint-disable-line react-hooks/exhaustive-deps
  const reintentar = useCallback(() => { setS(null); pedir(); }, [pedir]);
  // el saldo no se queda viejo: al volver a la pestaña, y cada 15 s mientras se ve. A los cinco minutos sin tocarla, cada
  // minuto; en cuanto te mueves, al instante (lo mismo que `QUIETA_MS` de ../../tienda2.jsx)
  useEffect(() => {
    if (!dc) return undefined;
    let ult = 0, toque = Date.now();
    const ver = () => { if (document.hidden || vencida.current || Date.now() - ult < 2000) return; ult = Date.now(); pedir(); };
    const quieta = () => Date.now() - toque > QUIETA_MS;
    const t = setInterval(() => { if (!quieta() || Date.now() - ult >= 59000) ver(); }, 15000);
    const vuelve = () => { const q = quieta(); toque = Date.now(); if (q) ver(); };
    const vio = () => { toque = Date.now(); ver(); };
    const TOCA = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'];
    for (const e of TOCA) W.addEventListener(e, vuelve, { passive: true, capture: true });
    document.addEventListener('visibilitychange', vio);
    W.addEventListener('focus', vio);
    return () => {
      clearInterval(t);
      for (const e of TOCA) W.removeEventListener(e, vuelve, { capture: true });
      document.removeEventListener('visibilitychange', vio);
      W.removeEventListener('focus', vio);
    };
  }, [pedir, id]); // eslint-disable-line react-hooks/exhaustive-deps
  return [S, pedir, reintentar];
}

// el arte, ya leído: es un texto grande, y leerlo de la memoria del navegador en cada entrada costaba
let ARTE = null;
function leerArte() {
  if (ARTE) return ARTE;
  try { ARTE = JSON.parse(sessionStorage.getItem('lg:tienda-arte') || 'null'); } catch (e) { ARTE = null; }
  return ARTE;
}
let arteP = null;
const bajaArte = (anon) => arteP || (arteP = Promise.resolve(anon || typeof W.conCuenta !== 'function' ? postAnon('/api/avisos/tienda-arte') : W.conCuenta('/api/avisos/tienda-arte', { v: '' })).then((j) => {
  if (!(j && j.ok && j.p)) return null;
  ARTE = { v: j.v, css: j.css, p: j.p };
  try { sessionStorage.setItem('lg:tienda-arte', JSON.stringify(ARTE)); } catch (e) { /* igual */ }
  usarCss('tienda-arte-' + ARTE.v, ARTE.css);
  return ARTE;
}).finally(() => { arteP = null; }));
/** El arte de la Tienda (los moldes de cada pieza y su CSS), una vez por versión: `{ v, css, p }`, `null` mientras llega o `{ mal }` si no se pudo. Es el mismo pedido y la misma copia que usa la de hoy */
export function useArte(v, anon) {
  const [A, setA] = useState(() => { const c = leerArte(); return c && c.v === v ? c : null; });
  useEffect(() => {
    if (!v) return undefined;
    const c = leerArte();
    if (c && c.v === v && c.p) { usarCss('tienda-arte-' + v, c.css); setA(c); return undefined; }
    let vivo = true, otra = null, veces = 0;
    // a la tercera se dice que no se pudo (`mal`): sin esto la Tienda se quedaba en «Cargando» para siempre
    const seguir = () => { if (!vivo) return; if (++veces < 3) otra = setTimeout(pide, 2500 * veces); else setA({ mal: true }); };
    const pide = () => {
      bajaArte(anon).then((a) => { if (!vivo) return; if (a) setA(a); else seguir(); }).catch(seguir);
    };
    pide();
    return () => { vivo = false; clearTimeout(otra); };
  }, [v, anon]);
  return A;
}

const ERRORES = { incluida: 'Esta versión viene gratis con su pieza: no se compra sola.', no_la_tienes: 'Todavía no la tienes.', regalo: 'Eso ya no está: recarga la Tienda.',
  vencido: 'Esa sorpresa era de ayer: hoy tienes otras.', modo: 'En esta vista no se compra ni se guarda nada.', pronto: 'Todavía no se vende.', saldo: 'No te alcanzan los Puntos.',
  ya_la_tienes: 'Ya es tuya.', premium: 'Es sólo para quien tiene Premium.', fuera_de_fecha: 'Ya no se vende.', todavia_no: 'Todavía no está a la venta.', cerrada: 'La venta ya cerró.',
  agotada: 'Se agotaron.', no_jugaste: 'Es para quien compitió en la temporada.', usada: 'Ya te la pusiste: no se puede deshacer.', tarde: 'Pasaron las 24 horas.',
  ya_deshecha: 'Ya la deshiciste una vez.', no_se_puede: 'No se puede deshacer.', tope: 'Ya mandaste tus regalos de esta semana.', ya_lo_tiene: 'Ya lo tiene.',
  no_verificado: 'Esa persona no está verificada.', no_se_regala: 'No se regala.', verificate: 'Primero verifícate.', no_miembro: 'El drop del día es para quien ya está verificado.',
  ya: 'Ya abriste el de hoy.', todavia: 'Tus Puntos todavía no están listos: prueba en un rato.', lista_llena: 'Tu lista está llena: saca alguna para sumar otra.',
  red: 'No hay conexión: prueba de nuevo.', ranura: 'Esa pieza no va ahí.' };
/** Por qué no se pudo, en palabras */
export const errorTienda = (e) => ERRORES[e] || 'No se pudo: prueba de nuevo.';

// 🧪 MODS → PROBAR, sólo el dueño: «Tenerlo todo», «Dinero de prueba» y «Ver como un usuario» (las mismas vistas de la Tienda de hoy,
// `verComo()` de mods_vistas.js). Con una prendida, NADA sale al servidor: lo que compras o te pones queda aquí hasta que la apagues.
const VISTA = { modo: '', S: null, inv: [], puesto: {}, pinta: null };
export function useVista(S0, dc) {
  const M = useModsEstado(), [vez, setVez] = useState(0), jefe = !!dc && String(dc.id) === DUENO;
  const pr = jefe && !!M.prueba, di = jefe && !!M.dinero, us = jefe && !pr && !di && (!!M.usuario || M.vista === 'usuario');
  const S = useMemo(() => {
    if (!(S0 && S0.ok && S0.cat && S0.yo)) return S0;
    const s = verComo(S0, pr, us, di);
    if (s === S0) return S0;
    const ya = new Set(s.yo.inv.map((x) => x.p));
    s.yo.inv = s.yo.inv.concat(VISTA.inv.filter((x) => !ya.has(x.p)));
    s.yo.puesto = Object.assign({}, s.yo.puesto, VISTA.puesto);
    return s;
  }, [S0, pr, di, us, vez]);
  useEffect(() => {
    if (!(S && S.modo)) { VISTA.inv = []; VISTA.puesto = {}; }
    Object.assign(VISTA, { modo: (S && S.modo) || '', S, pinta: () => setVez((n) => n + 1) });
    return () => { VISTA.modo = ''; };
  }, [S]);
  return S;
}
function deMentira(d) {
  const { S, modo } = VISTA, col = d.accion === 'comprar-col' ? ((S.cat.colecciones || {})[d.col] || {}).piezas || [] : null;
  if (modo === 'dinero' && /^comprar/.test(d.accion)) {
    const ids = (col || d.piezas || [d.pieza]).filter(Boolean);
    ids.forEach((p) => VISTA.inv.push({ p, o: 'prueba', pagado: 0, t: Date.now(), usada: false, deshacer: false }));
    if (d.accion === 'comprar-puesto') ids.forEach((p) => { if (S.cat.piezas[p]) VISTA.puesto[ranuraDe(S.cat.piezas[p])] = p; });
  } else if (modo !== 'usuario' && d.accion === 'poner') VISTA.puesto[d.ranura] = d.pieza || null;
  else return { error: 'modo' };
  if (VISTA.pinta) VISTA.pinta();
  return { ok: true };
}
/** Manda una acción de la Tienda con tu sesión. Contesta lo del servidor, o `{ error }` */
export function accionTienda(d) {
  if (VISTA.modo) return Promise.resolve(deMentira(d));
  if (typeof W.conCuenta !== 'function') return Promise.resolve({ error: 'red' });
  return Promise.resolve(W.conCuenta('/api/avisos/tienda-accion', d)).then((j) => j || { error: 'red' }).catch(() => ({ error: 'red' }));
}

/** Las sorpresas de hoy: cuántas son, cuáles destapaste (`ab[i]`) y de qué día. `loc`: las recién destapadas en esta visita */
export function sorpresas(S, loc) {
  const v = (S.cat.vitrina && S.cat.vitrina.ids) || [];
  const R = S.yo && S.yo.regalos_dia;
  return { n: R ? R.n : Math.min(8, v.length), ab: Object.assign({}, R ? R.ab : {}, (R && loc && loc[R.dia]) || {}), dia: R ? R.dia : '' };
}
/** La próxima medianoche del este (las sorpresas y el drop del día cambian ahí), en milisegundos */
export function medianocheEste(ahora) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ahora));
  const v = (t) => Number((f.find((x) => x.type === t) || {}).value) || 0;
  const pasados = ((v('hour') % 24) * 3600 + v('minute') * 60 + v('second')) * 1000;
  return ahora + (86400000 - pasados);
}
/** «el 1 de enero»: el día en que algo se va, en hora del este. Si se va justo a medianoche, es el día anterior entero */
export function hastaDia(t) {
  return 'el ' + new Intl.DateTimeFormat('es', { timeZone: 'America/New_York', day: 'numeric', month: 'long' }).format(new Date(t - 1000));
}
/** «14:41:56» */
export function reloj(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const dd = (x) => String(x).padStart(2, '0');
  return dd(Math.floor(s / 3600)) + ':' + dd(Math.floor((s % 3600) / 60)) + ':' + dd(s % 60);
}
/** La hora que es, cada segundo, sólo con la pestaña a la vista */
export function useSegundo(activo = true) {
  const [t, setT] = useState(() => Date.now());
  useEffect(() => {
    if (!activo) return undefined;
    const i = setInterval(() => { if (!document.hidden) setT(Date.now()); }, 1000);
    return () => clearInterval(i);
  }, [activo]);
  return t;
}

/** La moneda dibujada, para al lado de un precio */
export const Moneda = () => (
  <svg className="td-mon" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="17.5" rx="8" ry="3.6" fill="#b88a16" stroke="#111" strokeWidth="1.6" /><ellipse cx="12" cy="12.6" rx="8" ry="3.6" fill="#d9a520" stroke="#111" strokeWidth="1.6" /><ellipse cx="12" cy="7.6" rx="8" ry="3.6" fill="#ffd84d" stroke="#111" strokeWidth="1.6" /></svg>
);
/** Un precio en Puntos: «🪙 4.000», o «Gratis» */
export function Precio({ n, antes, className }) {
  return (
    <span className={'td-mo' + (className ? ' ' + className : '')}>
      <Moneda />{antes && antes > n ? <s>{pts(antes)}</s> : null}<b>{n > 0 ? pts(n) : 'Gratis'}</b>
      <span className="td-ocu">{n > 0 ? ' Puntos de Tienda' : ''}</span>
    </span>
  );
}
