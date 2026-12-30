// 🎞️ CÓMO SE MUEVE LA PÁGINA ENTERA (Dlx, 30/12/2026: «crear las animaciones, las transiciones también, y quitar eso si es que la opción
// de menos animaciones está activada… que sean chulas, tampoco que sean exageradas»).
//
// · cambiar de página: un trazo rosado cruza bajo la cabecera y lo nuevo entra por partes, hacia el lado al que fuiste
// · las pestañas de una sección: el bloque rosado se desliza de una a la otra
// · tocar la tarjeta de alguien: la tarjeta vuela hasta su perfil
// · bajar: cada título se pinta la primera vez que llegas, las tarjetas se reparten y las barras se llenan
// · cerrar una ventana: se va por donde vino
// · cambiar de tema: el color se riega desde donde tocaste
//
// ⚠️ TODO pregunta antes por `quieto()` («Menos animaciones» de Ajustes, o la opción del celular): entonces no se mueve nada.
// ⚠️ Sólo `transform`, `opacity` y `clip-path`, con la Web Animations API y sin `fill` al final: si algo se corta a la mitad, la página
// queda como debe. Nada se esconde esperando a que corra una animación.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { quieto } from '../anima.js';
import { trasAcomodar } from './medida.js';
import { ENTRA } from './partes.jsx';

const W = typeof window !== 'undefined' ? window : {};
const SALE = 'cubic-bezier(.23,1,.32,1)', VA = 'cubic-bezier(.77,0,.175,1)';
const raiz = () => { const a = document.getElementById('inicio-nuevo'); return (a && a.shadowRoot) || null; };
const anima = (el, k, o) => { try { return el.animate(k, Object.assign({ easing: SALE }, o)); } catch (e) { return null; } };
/** Un celular muy justo o con «Ahorro de datos»: se queda lo que orienta (el trazo, las pestañas) y se va lo que adorna */
const justo = () => (navigator.deviceMemory || 8) <= 2 || !!(navigator.connection && navigator.connection.saveData);

/* ── de una página a la otra ── */
// en qué orden están, para entrar desde ese lado: la barra de abajo y las pestañas de cada sección
const ORDEN = [
  ['/', 'ranking/', 'eventos/', 'videos/', 'cuenta/'],
  ['tienda/', 'pase/', 'pase/misiones', 'pase/drops', 'inventario/'],
  ['publicaciones/', 'rival/', 'crews/', 'invitar/'],
  ['eventos/', 'ligas/', 'salon/', 'competencias/'],
  ['cuenta/', 'cuenta/tuyo', 'ajustes/'],
];
const NAVS = '.cm-nav,.lg-nv,.ps-nv,.td-nv';
let antes = null, atras = false, pestana = null;
if (W.addEventListener) W.addEventListener('popstate', () => { atras = true; setTimeout(() => { atras = false; }, 600); });

const hacia = (a, b) => {
  for (const o of ORDEN) { const i = o.indexOf(a), j = o.indexOf(b); if (i >= 0 && j >= 0 && i !== j) return j > i ? 1 : -1; }
  return 0;
};

/** El trazo bajo la cabecera. `espera`: la página todavía se está bajando, y se queda a medio camino hasta que llega */
let tr = null;
function trazo(espera) {
  const R = raiz(), i = R && R.querySelector('.mv-tr>i');
  if (!i || quieto()) return;
  if (espera) {
    if (tr) return;
    const w = anima(i, [{ transform: 'translateX(-101%)' }, { transform: 'translateX(-38%)', offset: 0.1 }, { transform: 'translateX(-8%)' }], { duration: 15000, fill: 'forwards' });
    tr = w;
    if (w) w.onfinish = () => { w.cancel(); if (tr === w) tr = null; };
    return;
  }
  // si ya iba a medio camino, sigue desde ahí: el primer cuadro queda sin decir y lo pone el que venía andando (preguntarle dónde iba
  // obligaba a acomodar la página nueva entera en ese instante)
  const w = tr, medio = { offset: 0.5, transform: 'translateX(0)' }, fuera = { transform: 'translateX(101%)' };
  const t = anima(i, w ? [medio, fuera] : [{ transform: 'translateX(-101%)' }, medio, fuera], { duration: 440, easing: 'ease-in-out', fill: 'forwards' });
  tr = t;
  if (t) t.onfinish = () => { if (w) w.cancel(); t.cancel(); if (tr === t) tr = null; };
}

/** La página a la que vas, desde que la tocaste: las barras la marcan sin esperar a que llegue. `pagina` es la que se ve */
export function useYendo(pagina) {
  const [y, setY] = useState(null);
  useEffect(() => { const f = (e) => setY(e.detail); W.addEventListener('lg:va', f); return () => W.removeEventListener('lg:va', f); }, []);
  useEffect(() => { setY(null); }, [pagina]);
  return y === null ? pagina : y;
}

/** Tocaste para ir a otra página. El trazo sale YA, un cuadro antes de armarla: ese movimiento lo lleva la gráfica, así que sigue
 *  andando aunque el celular esté ocupado. Contesta si hay que esperar ese cuadro (sin animaciones, no se espera nada) */
export function sale() {
  if (antes === null || document.hidden || quieto()) return false;
  trazo(true);
  return !!tr;
}

// el bloque rosado, de la pestaña de antes a la de ahora
function corrida(R) {
  const n = R.querySelector('#nv-pagina ' + NAVS.split(',').join(',#nv-pagina '));
  if (!n) { pestana = null; return; }
  trasAcomodar(n, () => {
    const b = n.querySelector('[aria-current=page]');
    if (!b) { pestana = null; return; }
    const c = b.getBoundingClientRect(), a = pestana, o = b.parentNode.getBoundingClientRect();
    pestana = { x: c.left, w: c.width, y: c.top, t: Date.now() };
    if (!a || quieto() || Math.abs(a.y - c.top) > 90 || Math.abs(a.x - c.left) < 4) return;
    const caja = b.parentNode;
    caja.classList.add('mv-qt');           // sin el desvanecido de cada pestaña: el color de `b` se lee ya puesto, y sólo se ve correr el bloque
    const p = document.createElement('i'), z = c.width ? b.offsetWidth / c.width : 1;    // con la página ampliada, un píxel de pantalla no es uno de acá
    p.className = 'mv-pe';
    p.setAttribute('aria-hidden', 'true');
    // el color, el de esa pestaña: rosado en casi todas, blanco en el Pase
    p.style.cssText = 'background:' + getComputedStyle(b).backgroundColor + ';left:' + ((c.left - o.left) * z + b.parentNode.scrollLeft) + 'px;top:' + (c.top - o.top) * z + 'px;width:' + b.offsetWidth + 'px;height:' + b.offsetHeight + 'px';
    caja.classList.add('mv-na');
    caja.appendChild(p);
    const v = anima(p, [{ transform: 'translateX(' + (a.x - c.left) * z + 'px) scaleX(' + (a.w / c.width) + ')' }, { transform: 'none' }], { duration: 300 });
    const fin = () => { p.remove(); caja.classList.remove('mv-na'); requestAnimationFrame(() => requestAnimationFrame(() => caja.classList.remove('mv-qt'))); };
    if (v) { v.onfinish = fin; v.oncancel = fin; } else fin();
  });
}

// el cuerpo de la página y sus secciones: casi todas son `main > section`; los perfiles van sin `main`, y «Tu cuenta» y la Guía llevan
// las suyas un piso más adentro. Una ventana (la llave) no tiene: entra con su propio movimiento
const cuerpo = (pag) => pag && (pag.querySelector(':scope>main') || pag.querySelector(':scope>div'));
const trozos = (m) => [...m.children].flatMap((e) => (e.tagName === 'DIV' && e.querySelector(':scope>section') ? [...e.children] : [e])).filter((e) => !e.matches(NAVS + ',dialog,style,script'));
const partes = (m) => trozos(m).filter((e) => e.offsetHeight > 24);     // las que se ven. ⚠️ mide: sólo con la página recién puesta

function llega(ruta, lugar) {
  const R = raiz(), main = cuerpo(R && R.getElementById('nv-pagina'));
  const de = antes;
  antes = lugar;
  oye(R);
  if (!R) return;
  corrida(R);
  if (de === null || de === lugar) { mira(main, lugar); return; }      // la primera entra con la pantalla de carga
  trazo(false);
  mira(main, lugar);
  ENTRA.hasta = performance.now() + (quieto() ? 0 : 450);
  if (!main || quieto()) return;
  // con una tarjeta en el aire, la página aparece en su lugar: el vuelo mide adónde va, y si todo se corre aterriza al lado
  const h = toque && toque.c ? 0 : hacia(de, lugar), x = h * 34, y = h || (toque && toque.c) ? 0 : atras ? -16 : 18;
  partes(main).slice(0, 3).forEach((e, i) => {
    // ⚠️ nunca desde 0: si el celular se traba armando la página, ese cuadro se queda en pantalla y se vería negro
    anima(e, { opacity: [0.45, 1] }, { duration: 240, delay: i * 45, fill: 'backwards', easing: 'ease-out' });
    if (x || y) anima(e, { transform: ['translate(' + x + 'px,' + y + 'px)', 'none'] }, { duration: 340, delay: i * 45, fill: 'backwards' });
  });
  vuela(main);
  if (main) trasCarga(R.getElementById('nv-pagina'), main);
}

// Lo que reemplaza a un «Cargando» también entra, en vez de aparecer de golpe. Se mira sólo mientras haya uno a la vista
let carga = null;
function trasCarga(pag, main) {
  if (carga) carga();
  const de = [...main.querySelectorAll('[role=status]')].find((x) => /^Cargando/.test(x.textContent) && x.getBoundingClientRect().top < W.innerHeight);
  if (!de) return;
  const ya = new Set(partes(main)), o = new MutationObserver(() => {
    if (de.isConnected && /^Cargando/.test(de.textContent)) return;
    carga();
    const m = cuerpo(pag);
    if (!m || quieto()) return;
    partes(m).filter((e) => !ya.has(e) && e.getBoundingClientRect().top < W.innerHeight).slice(0, 3).forEach((e, i) => {
      anima(e, { opacity: [0.3, 1] }, { duration: 240, delay: i * 45, fill: 'backwards', easing: 'ease-out' });
      anima(e, { transform: ['translateY(16px)', 'none'] }, { duration: 320, delay: i * 45, fill: 'backwards' });
    });
  });
  const t = setTimeout(() => carga && carga(), 9000);
  carga = () => { o.disconnect(); clearTimeout(t); carga = null; };
  o.observe(pag, { childList: true, subtree: true, characterData: true });
}

/** Va adentro del `Suspense`, después de la página: su efecto corre cuando la página de verdad ya está puesta */
export function Llega({ ruta, lugar }) {
  useLayoutEffect(() => { llega(ruta, lugar); }, [lugar]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
/** Y éste, en lo que se ve mientras se baja */
export function Baja() {
  useLayoutEffect(() => { if (antes !== null) trazo(true); }, []);
  return null;
}

/* ── la tarjeta que vuela a su perfil ── */
// Al tocarla se levanta (una copia, encima de todo) y se queda a la vista mientras el perfil se arma debajo; cuando la pantalla ya
// está quieta, vuela a su lugar. Así el rato en que el celular está ocupado no se nota
const CARTA = /\/(temporada|competitivo|competitiva|servidor|pais)[^/]*\.webp/;
const cualEs = (s) => (String(s || '').match(CARTA) || [])[1];
const deQuien = (s) => String(s || '').split('?')[0].replace(/\/[^/]*$/, '');
let toque = null, oida = null, boton = null, abrio = null;
// la copia se dibuja en el momento: pedirla otra vez como imagen podía llegar cuando ya había volado
function calca(q) {
  const c = document.createElement('canvas'), im = q.im, k = Math.min(1, 480 / im.naturalWidth);
  c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
  try { c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); } catch (e) { return null; }
  c.className = 'mv-ca';
  c.setAttribute('aria-hidden', 'true');
  c.style.cssText = 'width:' + q.r.width + 'px;height:' + q.r.height + 'px;left:' + q.r.left + 'px;top:' + q.r.top + 'px';
  return c;
}
function oye(R) {
  if (!R || oida === R) return;
  oida = R;
  // «Felicitar» vive en la cañería de siempre y se llama desde seis páginas: el salto sale de lo que tocaste
  const f = W.felicitar;
  if (typeof f === 'function') W.felicitar = function felicitar(...x) { if (boton && Date.now() - boton.t < 900) salpica(abrio && abrio.isConnected && !/elicit/.test(boton.b.textContent) ? abrio : boton.b); return f.apply(this, x); };
  R.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('a,button');
    const im = b && (e.target.tagName === 'IMG' && CARTA.test(e.target.src) ? e.target : [...b.querySelectorAll('img')].find((x) => CARTA.test(x.src)));
    boton = b ? { b, t: Date.now() } : null;
    if (b && /^(Felicit|Cerrar)/.test(b.textContent.trim())) abrio = b;      // el que abre la bandeja: la mano elegida se va con ella, y el salto sale de acá
    toque = im && im.complete && im.naturalWidth ? { im, src: im.src, r: im.getBoundingClientRect(), t: Date.now() } : null;
  }, true);
  W.addEventListener('lg:va', (e) => {
    const q = toque, r = q && q.r;
    if (!q || q.c || (e.detail !== 'r' && e.detail !== 'cuenta') || Date.now() - q.t > 900 || quieto()) return;
    if (r.width < 40 || r.top < 40 || r.bottom > W.innerHeight - 20) return;     // a medio tapar, no: saltaría por encima de la barra
    q.c = calca(q);
    if (!q.c) return;
    R.appendChild(q.c);
    q.sube = anima(q.c, [{ transform: 'none' }, { transform: 'scale(1.05)' }], { duration: 140, fill: 'forwards' });
    q.fuera = setTimeout(() => q.c.remove(), 4000);
  });
}
/** Corre `f` cuando la pantalla ya no se traba (dos cuadros seguidos a tiempo), o a los `max` ms */
function enCalma(f, max) {
  const t0 = performance.now();
  let u = t0, n = 0;
  requestAnimationFrame(function p(t) {
    n = t - u < 34 ? n + 1 : 0;
    u = t;
    if (n > 1 || t - t0 > max) f(); else requestAnimationFrame(p);
  });
}
function vuela(main) {
  const q = toque;
  toque = null;
  if (!q || !q.c) return;
  ENTRA.hasta = performance.now() + 900;
  const f = q.c, t0 = Date.now(), de = deQuien(q.src), cual = cualEs(q.src), alto = W.innerHeight;
  const adentro = (r, piso) => r.width > 40 && r.bottom > 40 && r.top < alto * piso;
  const adonde = () => {
    const c = [...main.querySelectorAll('img')].filter((x) => CARTA.test(x.src) && deQuien(x.src) === de).map((x) => [x, x.getBoundingClientRect()])
      .filter(([, r]) => r.width > 90 && adentro(r, 0.8))
      // en el abanico están las cuatro: la misma que tocaste, y si no, la de adelante (las giradas miden más de lo que son)
      .sort((a, b) => (cualEs(b[0].src) === cual) - (cualEs(a[0].src) === cual) || b[0].offsetWidth - a[0].offsetWidth)[0];
    if (c) return { el: c[0], r: c[1] };
    // en el celular el perfil de otro abre con su cara y la tarjeta queda más abajo: entonces va a la cara
    const cara = main.querySelector('.pf-zft0'), r = cara && cara.getBoundingClientRect();
    return r && adentro(r, 0.6) ? { el: cara, r, cara: true } : null;
  };
  const ve = () => {
    const d = main.isConnected && adonde();
    if (!d) {
      if (main.isConnected && Date.now() - t0 < 900) { requestAnimationFrame(ve); return; }
      const s = anima(f, { opacity: [1, 0] }, { duration: 160, fill: 'forwards' });
      if (s) s.onfinish = () => f.remove(); else f.remove();
      return;
    }
    const w = q.r.width, h = q.r.height, cy = d.cara ? h * 0.36 : h / 2, r = d.r;
    const x = r.left + r.width / 2 - q.r.left - w / 2, y = r.top + r.height / 2 - q.r.top - cy, e = r.width / (d.cara ? w * 0.74 : w);
    const c = (k) => 'circle(' + k + 'px at 50% ' + cy + 'px)';
    const llego = 'translate(' + x + 'px,' + y + 'px) scale(' + e + ')', dura = 420;
    f.style.transformOrigin = '50% ' + cy + 'px';
    if (q.sube) q.sube.cancel();
    const tapa = anima(d.el, { opacity: [0, 0] }, { duration: 3000 });         // lo de abajo espera a que aterrice
    // el viaje va solo en su animación (así lo lleva la gráfica); volverse redonda para la cara, en otra
    if (d.cara) anima(f, { clipPath: [c(h), c(w * 0.37)] }, { duration: dura, fill: 'forwards' });
    const v = anima(f, [{ transform: 'scale(1.05)' },
      { transform: 'translate(' + x * 0.9 + 'px,' + (y * 0.9 - 6) + 'px) scale(' + (1.05 + (e - 1.05) * 0.9) + ') rotate(' + (x > 0 ? 2 : -2) + 'deg)', offset: 0.6 },
      { transform: llego }], { duration: dura, fill: 'forwards' });
    const fin = () => {
      if (tapa) tapa.cancel();
      const s = anima(f, { opacity: [1, 0] }, { duration: 120, fill: 'forwards' });
      if (s) s.onfinish = () => { clearTimeout(q.fuera); f.remove(); }; else f.remove();
    };
    if (v) v.onfinish = fin; else fin();
  };
  enCalma(ve, 700);
}

/* ── lo que se pinta al bajar, una sola vez por página ── */
const VISTAS = new Set();
let ojo = null, nuevas = null;
// de `k` a como está. ⚠️ Un solo cuadro sin `offset` va al revés: sale de como está y termina en `k`
const desde = (k) => [Object.assign({ offset: 0 }, k)];
function entra(s) {
  const t = s.querySelector('h2');
  if (t && t.offsetWidth) {
    anima(t, { clipPath: ['inset(-12% 100% -24% -2%)', 'inset(-12% -6% -24% -2%)'] }, { duration: 460 });
    anima(t, desde({ transform: 'translateX(-14px)' }), { duration: 460, composite: 'add' });
  }
  // en la Tienda y el Pase las tarjetas ya llevan su efecto y su marco encima: ésas no se reparten
  (s.closest('.tt,.pz') ? [] : [...s.querySelectorAll('img')]).filter((x) => CARTA.test(x.src) && x.offsetWidth > 60).slice(0, 7).forEach((x, i) => {
    anima(x, desde({ transform: 'translateY(26px) rotate(' + (i % 2 ? 4 : -4) + 'deg)' }), { duration: 420, delay: 60 + i * 45, fill: 'backwards', composite: 'add' });
    anima(x, desde({ opacity: 0 }), { duration: 200, delay: 60 + i * 45, fill: 'backwards', easing: 'ease-out' });
  });
  [...s.querySelectorAll('[style*="width"]')].filter((x) => x.offsetHeight > 2 && x.offsetHeight < 18 && x.offsetWidth > 16).slice(0, 12).forEach((x, i) => {
    anima(x, desde({ transform: 'translateX(-50%) scaleX(0)' }), { duration: 620, delay: 80 + i * 40, fill: 'backwards', composite: 'add' });
  });
}
function mira(main, lugar) {
  if (ojo) { ojo.disconnect(); ojo = null; }
  if (nuevas) { nuevas.disconnect(); nuevas = null; }
  if (!main || VISTAS.has(lugar) || quieto() || justo() || typeof IntersectionObserver !== 'function') return;
  VISTAS.add(lugar);
  const ya = new WeakSet();
  const o = new IntersectionObserver((L) => L.forEach((e) => {
    if (!e.isIntersecting) return;
    o.unobserve(e.target);
    // lo que ya estaba a la vista, o llegó de un salto, se queda quieto
    if (e.boundingClientRect.top > W.innerHeight * 0.45 && W.scrollY > 40 && !quieto()) entra(e.target);
  }), { rootMargin: '0px 0px -9% 0px' });
  const pon = () => trozos(main).forEach((s) => { if (!ya.has(s)) { ya.add(s); o.observe(s); } });
  pon();
  ojo = o;
  nuevas = new MutationObserver(pon);
  nuevas.observe(main, { childList: true });
}

/* ── cerrar una ventana ── */
/** Antes de cerrar `d`, la despide por donde entró; después corre `cierra` */
export function despide(d, cierra) {
  if (!d || quieto() || !d.animate) { cierra(); return; }
  if (d.dataset.va) return;
  d.dataset.va = '1';
  const c = d.classList, abajo = c.contains('nv-hoja-abajo') || (c.contains('fdw') && W.innerWidth <= 740);
  const a = c.contains('nv-hoja-der') ? '34px 0' : c.contains('nv-hoja-arr') ? '0 -14px' : abajo ? '0 ' + ((parseFloat(d.style.translate.split(' ')[1]) || 0) + 56) + 'px' : '0 10px';     // si la venías bajando con el dedo, sigue desde ahí
  const L = [anima(d, [{ opacity: 0, translate: a }], { duration: 150, fill: 'forwards' })];
  try { L.push(d.animate({ opacity: [1, 0] }, { duration: 150, fill: 'forwards', pseudoElement: '::backdrop' })); } catch (e) { /* sin fondo que apagar */ }
  setTimeout(() => { delete d.dataset.va; cierra(); L.forEach((x) => { if (x) x.cancel(); }); }, 145);
}

/* ── el color que se riega ── */
const TINTA = '::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal}::view-transition-new(root){z-index:2}::view-transition-old(root){z-index:1}';
/** Cambia algo de toda la página (el tema) y lo nuevo se abre como tinta desde donde tocaste */
export function riega(e, cambia) {
  if (quieto() || typeof document.startViewTransition !== 'function') { cambia(); return; }
  if (!document.getElementById('mv-tinta')) { const s = document.createElement('style'); s.id = 'mv-tinta'; s.textContent = TINTA; document.head.appendChild(s); }
  const b = e && e.currentTarget && e.currentTarget.getBoundingClientRect ? e.currentTarget.getBoundingClientRect() : null;
  const x = b ? b.left + b.width / 2 : W.innerWidth / 2, y = b ? b.top + b.height / 2 : W.innerHeight / 2;
  const r = Math.hypot(Math.max(x, W.innerWidth - x), Math.max(y, W.innerHeight - y));
  try {
    const v = document.startViewTransition(() => { flushSync(cambia); });
    v.ready.then(() => {
      document.documentElement.animate({ clipPath: ['circle(0 at ' + x + 'px ' + y + 'px)', 'circle(' + r + 'px at ' + x + 'px ' + y + 'px)'] },
        { duration: 520, easing: VA, pseudoElement: '::view-transition-new(root)' });
    }).catch(() => {});
  } catch (err) { cambia(); }
}

/* ── un saldo que cambia ── */
/** El número llega contando del de antes al de ahora; la primera vez sale puesto */
export function Saldo({ v, f }) {
  const [x, setX] = useState(v), de = useRef(v);
  useEffect(() => {
    const a = de.current;
    de.current = v;
    if (a === v || typeof a !== 'number' || typeof v !== 'number' || quieto()) { setX(v); return undefined; }
    const t0 = performance.now();
    let id = requestAnimationFrame(function paso(t) {
      const p = Math.min(1, (t - t0) / 700);
      setX(Math.round(a + (v - a) * (1 - (1 - p) ** 3)));
      if (p < 1) id = requestAnimationFrame(paso);
    });
    return () => cancelAnimationFrame(id);
  }, [v]);
  return f ? f(x) : x;
}

/* ── dar me gusta, felicitar, votar ── */
/** Un salto y cuatro gotas, desde lo que tocaste */
export function salpica(el) {
  if (!el || quieto()) return;
  const d = el.querySelector('svg,img') || el;
  anima(d, { transform: ['scale(.7)', 'scale(1.28)', 'none'], offset: [0, 0.45, 1] }, { duration: 340 });
  if (justo()) return;
  const R = raiz(), c = d.getBoundingClientRect();
  if (!R) return;
  for (let i = 0; i < 6; i++) {
    const g = document.createElement('i'), a = (i / 6) * Math.PI * 2 + 0.5, q = 20 + (i % 3) * 9;
    g.className = 'mv-go';
    g.setAttribute('aria-hidden', 'true');
    g.style.cssText = 'left:' + (c.left + c.width / 2) + 'px;top:' + (c.top + c.height / 2) + 'px;--g:' + ['var(--mv-m)', 'var(--mv-v)', 'var(--mv-a)'][i % 3];
    R.appendChild(g);
    const v = anima(g, [{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: 'translate(calc(-50% + ' + Math.cos(a) * q + 'px),calc(-50% + ' + Math.sin(a) * q + 'px)) scale(.2)', opacity: 0 }], { duration: 420 });
    if (v) { v.onfinish = () => g.remove(); v.oncancel = () => g.remove(); } else g.remove();
  }
}
