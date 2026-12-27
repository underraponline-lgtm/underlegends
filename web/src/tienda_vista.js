// 🔍 EL ARTE DE LAS PIEZAS DE LA TIENDA Y SU VISTA GRANDE (02/12/2026). Vivía en tienda3.jsx; se mudó acá para que el
// Inventario (inv_tienda.jsx, «Lo de la Tienda») muestre lo tuyo con LA MISMA vista grande que la ficha de la Tienda, sin
// bajar la Tienda entera. Lo que se arma es texto (HTML), como en la Tienda: los moldes llegan del objeto con tres huecos
// —__FOTO__, __CARTA__ y __N__— que se llenan acá (ver tienda3.jsx y bot/tienda.js).
import { useCallback, useEffect, useLayoutEffect } from 'react';
import CSS_VISTA from './css/tienda_vista.css?inline';
import { usarCss } from './css.js';
import { RANURA_FX, cartaDeFx, datosFxTexto } from './puesto.js';

usarCss('tienda-vista', CSS_VISTA);

export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ── el arte: los moldes con tu foto, tu carta y tu nombre ──
// las imágenes del molde llevan su respaldo (`data-ini`): una cara o una carta que no carga pasa a la inicial o a la muestra
export function moldeX(X, h) {
  if (!h) return '';
  return h.split('src="__FOTO__"').join('src="__FOTO__" data-ini="' + X.ini + '"').split('src="__CARTA__"').join('src="__CARTA__" data-ini="' + X.cartaIni + '"')
    .split('__FOTO__').join(X.foto).split('__CARTA__').join(X.carta).split('__N__').join(X.n);
}
// 🃏 `X.vfx`: tus datos para los efectos por carta (el color de tu rango, de tu servidor, tu bandera: `datosFx()` de puesto.js)
export const envolver = (X, h) => `<span class="ta-raiz tz-w" style="--carta:url('${X.carta}');--dragon:url('/ul-blanco.png');${X.vfx ? X.vfx.style : ''}"${X.vfx ? X.vfx.attrs : ''}${X.cfx ? ` data-cfx="${X.cfx}"` : ''}>${h}</span>`;
// 🃏 CADA EFECTO, SOBRE SU CARTA (29/11/2026, Dlx con la captura de la Tienda: «asegúrate q cada tarjeta muestre la tarjeta q
// es»). El probador ya lo hacía (`carta()`), y el cuadro de la grilla (`vista()`) dibujaba tu Temporada en las cuatro
// secciones. `cfx` le dice al CSS qué forma tiene esa carta: el molde trae la de la Temporada (900/1314) y la Competitiva,
// la Servidor y la de País son más angostas o más anchas (tienda3.css, `[data-cfx]`)
// Sin esa carta (bloqueada o sin cuenta) va la muestra, que tiene la forma de la Temporada: ahí no se cambia la forma
export const conSuCarta = (X, id) => {
  if (!(id && X.cartas && X.fx && X.fx[id])) return X;
  const c = X.cartas[X.fx[id]] || X.cartas.temporada || X.carta;
  return Object.assign({}, X, { carta: c, cfx: c === X.cartaIni ? '' : X.fx[id] });
};
// 🙂 SIN FOTO, LA INICIAL: como en el resto de la página (Dlx: «la web con la inicial»). Quien no tiene cara en la tabla,
// o tiene un link de Discord que ya murió (cambió la foto), se probaba los aros sobre un ícono de imagen rota. La cara
// que falla se anota y no se vuelve a pedir en cada repintado
export const FOTO_MUERTA = new Set();
// y sin carta (sin cuenta, o todavía no tienes la de Temporada), una de muestra: la silueta de la carta y «Tu carta». Sin
// comillas simples adentro, porque va en un `url('…')` del estilo
export const CARTA_MUESTRA = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 438"><rect x="3" y="3" width="294" height="432" rx="10" fill="#17191E" stroke="#3A3D45" stroke-width="6"/><rect x="24" y="24" width="252" height="250" rx="6" fill="#22252B"/><circle cx="150" cy="128" r="46" fill="#2E3138"/><path d="M78 274c8-50 40-78 72-78s64 28 72 78z" fill="#2E3138"/><text x="150" y="338" text-anchor="middle" font-family="Archivo,Arial,sans-serif" font-weight="900" font-size="34" fill="#F6F6F6">TU CARTA</text><rect x="70" y="368" width="160" height="10" rx="5" fill="#2E3138"/><rect x="95" y="392" width="110" height="10" rx="5" fill="#2E3138"/></svg>');
export function inicialSvg(n) {
  const ch = ([...String(n || '').replace(/[^\p{L}\p{N}]/gu, '')][0] || '?').toUpperCase();
  return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#2A2A33"/><text x="50" y="50" dy=".35em" text-anchor="middle" font-family="Archivo,Arial,sans-serif" font-weight="900" font-size="50" fill="#F6F6F6">${ch}</text></svg>`);
}
export function avatar(X, aro, deco) {
  const a = aro && X.p[aro], d = deco && X.p[deco];
  return envolver(X, `<div class="ta-av"><img class="ta-av-foto" alt="" src="${X.foto}" data-ini="${X.ini}"><div class="ta-av-capa">${a ? moldeX(X, a.aro) : ''}</div><div class="ta-av-capa">${d ? moldeX(X, d.deco) : ''}</div></div>`);
}
export function nombre(X, id) {
  const a = id && X.p[id];
  if (!a) return envolver(X, `<span class="ta-nom" data-t="${X.n}">${X.n}</span>`);
  if (a.letras) return envolver(X, `<span class="ta-nom ta-${id.toLowerCase()}" data-t="${X.n}">${[...X.crudo].map((ch, i) => `<span class="ta-l" style="animation-delay:${(i * 0.13).toFixed(1)}s">${esc(ch)}</span>`).join('')}</span>`);
  return envolver(X, moldeX(X, a.nom));
}
// 🃏 cada efecto se prueba sobre SU carta (28/11/2026): el de la Competitiva, sobre tu Competitiva (sin ella, la muestra)
export function carta(X, id) {
  const a = id && X.p[id];
  const Y = conSuCarta(X, id);
  return envolver(Y, a && a.carta ? moldeX(Y, a.carta) : `<div class="ta-carta"><img alt="" src="${Y.carta}" data-ini="${Y.cartaIni}"></div>`);
}
export const vista = (X, id) => { const Y = conSuCarta(X, id); return envolver(Y, moldeX(Y, (X.p[id] || {}).v)); };
export const arteFondo = (X, id) => envolver(X, moldeX(X, (X.p[id] || {}).fondo));
export const enLugar = (X, id) => envolver(X, moldeX(X, (X.p[id] || {}).lugar));

// 🔍 LA VISTA GRANDE DE LA FICHA (02/12/2026, Dlx: «asegúrate de que muestre una vista previa de todo… y no un pedacito,
// sino una grande»). Cada pieza, puesta en lo tuyo y en grande: el aro, la deco y el nombre en tu foto con tu nombre
// abajo; el efecto, en su carta; y lo que tiene escena propia (los fondos en su lugar, lo del perfil, el cambio de nombre)
// es su arte de siempre, que está dibujado para un cuadro chico (medidas en px): va en una caja de 320 × 200 que se
// agranda con `zoom` hasta llenar el ancho (`useZoomVista`). Así se agranda todo junto, no sólo la caja
export const VG_W = 320;
export function vistaGrande(X, S, id) {
  const p = S.cat.piezas[id];
  const yo = (aro, deco, nom) => `<div class="tz-vg-yo">${avatar(X, aro, deco)}<div class="tz-vg-n">${nombre(X, nom)}</div></div>`;
  if (p.c === 'aro') return yo(id, null, null);
  if (p.c === 'deco') return yo(null, id, null);
  if (p.c === 'nom') return yo(null, null, id);
  if (p.c === 'carta') return `<div class="tz-vg-carta">${carta(X, id)}</div>`;
  return `<div class="tz-vg-esc" data-vg-zoom>${vista(X, id)}</div>`;
}
/** Agranda las vistas de escena (`data-vg-zoom`) al ancho de su escenario (`.tz-vg-stage`) al ancho que tienen: el HTML se rehace en cada cambio, así que
 *  se mide después de cada repintada, y otra vez si cambia el tamaño de la ventana */
export function useZoomVista(raiz) {
  const medir = useCallback(() => {
    const el = raiz.current;
    if (!el) return;
    el.querySelectorAll('[data-vg-zoom]').forEach((v) => {
      const caja = v.closest('.tz-vg-stage');
      const w = caja ? caja.clientWidth : 0;
      if (!w) return;
      const z = Math.max(1, Math.min(2.4, (w - 24) / VG_W));
      v.style.zoom = z.toFixed(3);
    });
  }, [raiz]);
  useLayoutEffect(medir);
  useEffect(() => {
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, [medir]);
}

/** Tus datos para los moldes (`X`): tu cara (o la inicial), tus cuatro cartas (o la muestra), tu nombre y de qué carta es
 *  cada efecto. Lo mismo que arma la Tienda (tienda3.jsx), para quien no la tiene abierta (el Inventario) */
export function armarX(liga, dc, k, arteP, piezas) {
  const fila = (liga.T && liga.T[k]) || (liga.X && liga.X[k]) || {};
  const crudo = String(fila.n || (dc && (dc.rapero || dc.n)) || 'Tú');
  const cara = (liga.avUrl && liga.avUrl(k, 1024)) || (dc && dc.av ? 'https://cdn.discordapp.com/avatars/' + dc.av + '.webp?size=1024' : null) || (liga.avNombre ? liga.avNombre(crudo, 1024) : null);
  const ini = inicialSvg(crudo);
  return { p: arteP, foto: esc(cara && !FOTO_MUERTA.has(cara) ? cara : ini), ini: esc(ini), carta: esc((k && liga.cartaUrl && liga.cartaUrl(k, 'temporada', false, true)) || CARTA_MUESTRA), cartaIni: esc(CARTA_MUESTRA), n: esc(crudo), crudo,
    cartas: Object.fromEntries(Object.keys(RANURA_FX).map((c) => [c, esc((k && liga.cartaUrl && liga.cartaUrl(k, c, false, true)) || CARTA_MUESTRA)])),
    fx: Object.fromEntries(Object.entries(piezas || {}).filter(([, p]) => p && p.c === 'carta').map(([id, p]) => [id, cartaDeFx(p)])),
    vfx: k ? datosFxTexto(k) : null };
}

/** El arte entero de la Tienda (con las vistas `v` y los lugares), el mismo pedido y la misma copia que usa tienda3.jsx
 *  (`lg:tienda-arte` en sessionStorage). Devuelve `{v, css, p}` o null */
export function pedirArteTienda(v) {
  let c = null;
  try { c = JSON.parse(sessionStorage.getItem('lg:tienda-arte') || 'null'); } catch (e) { c = null; }
  if (c && c.v === v && c.p) { usarCss('tienda-arte-' + c.v, c.css); return Promise.resolve(c); }
  if (typeof window.conCuenta !== 'function') return Promise.resolve(null);
  return Promise.resolve(window.conCuenta('/api/avisos/tienda-arte', { v: '' })).then((j) => {
    if (!(j && j.ok && j.p)) return null;
    const a = { v: j.v, css: j.css, p: j.p };
    try { sessionStorage.setItem('lg:tienda-arte', JSON.stringify(a)); } catch (e) { /* igual */ }
    usarCss('tienda-arte-' + a.v, a.css);
    return a;
  }).catch(() => null);
}
