// Las piezas de la Tienda, dibujadas como en la maqueta: en una caja del tamaño que le dé cada lugar (`--va` la foto, `--vc`
// la tarjeta, `--vn` el nombre) y con lo de quien mira. Los moldes son los del servidor (`tienda_vista.js`).
import { useEffect, useLayoutEffect, useState } from 'react';
import { limpio } from '../../liga.js';
import { armarX, arteFondo, avatar, nombre, vista } from '../../tienda_vista.js';
import { W, pts } from './tienda_util.jsx';
import { entran, trasAcomodar } from '../medida.js';
import { quieto } from '../../anima.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const Html = ({ c, h }) => <span className={c} dangerouslySetInnerHTML={{ __html: h || '' }} />;

/** `armarX()` más tu puesto y tus vecinos de verdad: los moldes traen de muestra «#228 · Temporada» y «MC 225, 2.703» */
export function armarReal(liga, dc, k, p, piezas) {
  const X = armarX(liga, dc, k, p, piezas);
  // sólo quien tiene puesto: la tabla trae al final a quien todavía no, y la muestra decía «#null»
  const T = (liga.d.tabla || []).filter((f) => f.pos), i = T.findIndex((f) => f.k === k);
  X.k = k;
  // la muestra de quien todavía no tiene tarjeta la escribe `tienda_vista.js`, que es de la página de hoy y dice «TU CARTA»
  const suya = (u) => String(u).split('TU%20CARTA').join('TU%20TARJETA');
  X.carta = suya(X.carta); X.cartaIni = suya(X.cartaIni);
  Object.keys(X.cartas).forEach((c) => { X.cartas[c] = suya(X.cartas[c]); });
  X.pos = i >= 0 ? T[i].pos : 0;
  X.vec = [-1, 0, 1, 2].map((d) => (i >= 0 ? T[i + d] : T[T.length - 4 + d + 1]) || null);
  return X;
}
const real = (X, h) => {
  let s = String(h || '');
  if (s.indexOf('#228 · Temporada') >= 0) s = s.split('#228 · Temporada').join((X.pos ? '#' + X.pos + ' · ' : '') + 'Temporada');
  // la maqueta firma con la marca, no con el nombre viejo del bot
  if (s.indexOf('<b>Liga Global</b><i>BOT</i>') >= 0) s = s.split('<b>Liga Global</b><i>BOT</i>').join('<b>Under Legends</b>');
  if (s.indexOf('MC 225') >= 0 && X.vec) {
    [['#225', 'MC 225', '2.703'], ['#226', '', '2.662'], ['#227', 'MC 227', '2.640'], ['#228', 'MC 228', '2.611']].forEach(([a, b, c], i) => {
      const f = X.vec[i];
      s = s.split('>' + a + '<').join('>' + (f ? '#' + f.pos : '') + '<').split('>' + c + '<').join('>' + (f ? f.ovr : '') + '<');
      if (b) s = s.split('>' + b + '<').join('>' + (f ? esc(limpio(f.n)) : '') + '<');
    });
  }
  return s;
};
/** La foto de quien es `X`, con el aro `a` y el adorno `d` (o sin nada) */
export const VFoto = ({ X, a, d }) => <Html c="va" h={X ? avatar(X, a || null, d || null) : ''} />;
export const VNom = ({ X, id }) => <Html c="vn" h={X ? nombre(X, id || null) : ''} />;
/** Una tarjeta, con su efecto o sola */
export function VCarta({ X, id, cual = 'temporada' }) {
  const c = X && id ? X.fx[id] || 'temporada' : cual;
  if (X && id) return <Html c={'vc k-' + c} h={vista(X, id)} />;
  return <span className={'vc k-' + c}><span className="ta-raiz"><span className="ta-carta">{X ? <img alt="" src={(X.cartas[c] || X.carta).replace(/&amp;/g, '&')} /> : null}</span></span></span>;
}
/** Una pieza cualquiera. `g`: grande, para el probador (un nombre va con su foto arriba) */
export function Vis({ X, S, id, g }) {
  const p = S.cat.piezas[id];
  if (!X || !p) return <span className="mz" />;
  if (p.c === 'aro') return <VFoto X={X} a={id} />;
  if (p.c === 'deco') return <VFoto X={X} d={id} />;
  if (p.c === 'nom') return g ? <span className="vj"><VFoto X={X} /><VNom X={X} id={id} /></span> : <VNom X={X} id={id} />;
  if (p.c === 'carta') return <VCarta X={X} id={id} />;
  return <span className="mz"><Html h={real(X, vista(X, id))} /></span>;
}
/** Lo mismo, en texto: la apertura de un Drop (../aperturas/) no es de React. La clase dice qué forma tiene */
export function piezaHtml(X, S, id) {
  const p = S.cat.piezas[id], c = p.c;
  const [k, h] = c === 'aro' ? ['f', avatar(X, id, null)] : c === 'deco' ? ['f', avatar(X, null, id)] : c === 'nom' ? ['n', nombre(X, id)] : c === 'carta' ? ['c', vista(X, id)] : ['e', real(X, vista(X, id))];
  return '<span class="ap-pz pz-' + k + '" aria-hidden="true"><span>' + h + '</span></span>';
}
/** El fondo de una pieza, si tiene (para detrás del probador) */
export const conFondo = (X, id) => (X && (X.p[id] || {}).fondo ? arteFondo(X, id) : '');

/** Lo que se ajusta a su casilla: las escenas de 320 × 200, los nombres largos y los títulos */
export function mide(h) {
  if (!h) return;
  // ⚠️ PRIMERO SE LEE TODO Y DESPUÉS SE ESCRIBE TODO. Leer un tamaño después de escribir otro obliga a acomodar la página entera, y acá
  // pasaba una vez por pieza: 2,7 segundos al abrir la Tienda en un celular normal (30/12/2026)
  const E = [...h.querySelectorAll('.mz')].map((m) => [m, m.clientWidth]);
  const V = [...h.querySelectorAll('.vn')].map((v) => [v.querySelector('.ta-nom'), Math.floor(v.clientWidth * 0.88)]).filter((x) => x[0] && x[1]);
  const Y = [...h.querySelectorAll('.yt h3')].map((t) => [t, t.clientWidth, 0.5]);
  E.forEach(([m, w]) => { const e = (w / 320).toFixed(4); if (w && m.style.getPropertyValue('--e') !== e) m.style.setProperty('--e', e); });
  entran(V.concat(Y));
}

// 🧊 LO QUE NO MIRAS NO SE MUEVE: en las grillas sólo se anima la pieza elegida o la que señalas; las demás quedan en un cuadro
// que se entiende (`FZ`: en qué punto de cada animación). En el teléfono, ninguna: son decenas a la vez.
const FZ = { 'ta-barrido': 0.12, 'ta-barridoC': 0.12, 'ta-glitch1': 0.2, 'ta-glitch2': 0.21, 'ta-glC1': 0.18, 'ta-glC2': 0.19, 'ta-aura': 0.25, 'ta-flash': 0.63, 'ta-rayo': 0.61, 'ta-haz': 0.5, 'ta-foco': 0.5,
  'ta-humo': 0.35, 'ta-humoc': 0.4, 'ta-centella': 0.5, 'ta-chispa': 0.5, 'ta-onda': 0.4, 'ta-holo': 0.5, 'ta-dragonc': 0.5, 'ta-corrienteVe': 0.62, 'ta-brasa': 0.4, 'ta-nota': 0.4, 'ta-gota': 0.7, 'ta-telonI': 0.3, 'ta-telonD': 0.3,
  'ta-flow': 0.11, 'ta-luz': 1, 'ta-ojo': 0.5, 'ta-platino': 0.1, 'ta-reflector': 0.13 };
const PUL = /barrido|reflector|gl[iC]|aura|flash|rayo|haz|platino|corrienteVe/;
const QUIETAS = '#tdgd .tpz,.td-nl .tpz,#tdrl button,#tdov button,#tdge .cjx.el';
// ⚠️ UNA SOLA PREGUNTA PARA TODAS, Y SÓLO POR LAS QUE CAMBIARON (31/12/2026, Dlx: «fui a la siguiente página y se me dio un lagueo… mi computadora
// es buena, imagínate un celular»). `getAnimations()` obliga a rehacer los estilos de la página, y se pedía pieza por pieza, en toda la Tienda y en
// cada toque: más de la mitad del tirón. `HECHAS` recuerda cómo quedó cada dibujo
const HECHAS = new WeakMap();
function fijas(raiz, B, movil) {
  if (!raiz || !raiz.getAnimations) return;
  const M = new Map();
  B.forEach(([b, v]) => {
    const n = b.querySelector('.ta-raiz') || b, viva = v && !movil;
    if (HECHAS.get(n) === viva) return;
    HECHAS.set(n, viva); M.set(b, { viva, L: [] });
  });
  if (!M.size) return;
  raiz.getAnimations({ subtree: true }).forEach((a) => {
    const n = a.effect && a.effect.target, b = n && /^ta-/.test(a.animationName || '') && n.closest(QUIETAS), m = b && M.get(b);
    if (m) m.L.push([a, a.effect.getComputedTiming()]);
  });
  M.forEach(({ viva, L }) => {
    const t = viva || (!movil && !L.some(([a]) => PUL.test(a.animationName)));
    L.forEach(([a, x]) => {
      if (t) { if (a.playState === 'paused') a.play(); return; }
      const q = FZ[a.animationName];
      if (typeof x.duration !== 'number' || !x.duration) return;
      a.currentTime = (+x.delay || 0) + x.duration * (q == null ? (((-x.delay / x.duration) % 1) + 1) % 1 || 0.4 : q);
      a.pause();
    });
  });
}
const puesta = (b) => b.getAttribute('aria-pressed') === 'true';
/** Mide y congela después de cada dibujo. El catálogo lo usa solo para lo suyo: pasar de página no toca el resto de la Tienda */
export function useDibujos(raiz, movil) {
  useLayoutEffect(() => trasAcomodar(raiz.current, () => mide(raiz.current)));
  useEffect(() => {
    const h = raiz.current;
    if (!h || quieto()) return undefined;
    const r = requestAnimationFrame(() => fijas(h, [...h.querySelectorAll(QUIETAS)].map((b) => [b, puesta(b)]), movil));
    return () => cancelAnimationFrame(r);
  });
}
/** Lo mismo para toda la Tienda, y además al cambiar el ancho y al pasar el ratón por una pieza */
export function useTiendaViva(raiz, movil) {
  useDibujos(raiz, movil);
  useEffect(() => {
    const F = document.fonts, f = () => mide(raiz.current);
    if (!F || !F.addEventListener) return undefined;
    F.addEventListener('loadingdone', f);
    return () => F.removeEventListener('loadingdone', f);
  }, [raiz]);
  useEffect(() => {
    const h = raiz.current;
    if (!h) return undefined;
    const sobre = (e) => {
      const b = e.pointerType === 'mouse' && e.target.closest && e.target.closest(QUIETAS);
      if (!b || b.contains(e.relatedTarget)) return;
      fijas(b, [[b, true]], movil);
      b.addEventListener('pointerleave', () => fijas(b, [[b, puesta(b)]], movil), { once: true });
    };
    const m = () => mide(h);
    h.addEventListener('pointerover', sobre);
    W.addEventListener('resize', m);
    return () => { h.removeEventListener('pointerover', sobre); W.removeEventListener('resize', m); };
  }, [raiz, movil]);
}
export function useMovil() {
  const q = () => !!(W.matchMedia && W.matchMedia('(max-width:740px)').matches);
  const [m, setM] = useState(q);
  useEffect(() => { const x = W.matchMedia('(max-width:740px)'), f = () => setM(x.matches); x.addEventListener('change', f); return () => x.removeEventListener('change', f); }, []);
  return m;
}

/** Un precio: «🪙 4.000», «Gratis», y lo que costaba tachado */
export const Mon = ({ liga, n, v }) => (
  <span className="td-mo"><img src={liga.d.r2 + '/web/k-pdt.webp'} alt="" width="34" height="34" />{v && v !== n ? <s><span className="ocu">Antes </span>{pts(v)}</s> : null}
    <b className="gr">{typeof n === 'string' ? n : n ? pts(n) : 'Gratis'}</b><span className="ocu"> Puntos de Tienda</span></span>
);
/** El botón de cinta de la maqueta. `t`: `v` verde, `k` negro, `k2` blanco */
export const Bt = ({ t, hecho, va, className, children, disabled, ...r }) => (
  <button type="button" className={'bt n' + (t ? ' ' + t : '') + (hecho ? ' hecho' : '') + (va ? ' nv-carga' : '') + (className ? ' ' + className : '')} disabled={disabled || va} aria-busy={va || undefined} {...r}>{children}</button>
);
export const Lk = ({ children, ...r }) => <button type="button" className="lk" {...r}>{children}</button>;
