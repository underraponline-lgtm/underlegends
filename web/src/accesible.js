// ♿ ACCESIBILIDAD, MÁS QUE «MENOS ANIMACIONES» (29/11/2026). Dlx, 20/11/2026: «más ajustes de sensibilidad… modo daltónico,
// quizás más cosas así». Cuatro ajustes en Tu cuenta → La app → Accesibilidad, guardados donde vive «Menos animaciones»:
// `lg:ajustes` de este navegador (`calma`, `dalt`, `alto`, `letra`, `mudo`). Por navegador y no por cuenta, a propósito: la
// letra grande que necesitas en el celular no es la que quieres en la compu.
//   · `dalt`  — modo daltónico. Ver LOS COLORES, abajo
//   · `alto`  — alto contraste: los grises de texto y de borde se alejan del fondo, lo semitransparente se vuelve casi
//               opaco y el foco del teclado se ve más
//   · `letra` — 1 (112 %) o 2 (125 %): la página entera con `zoom`, como ya se agranda en las pantallas anchas (vivo.css).
//               Letra por letra no sirve: rompe las cajas medidas en px (la llave, las fichas). Medido a 375 px en el
//               Inicio, Ranking, Eventos, Tienda y Tu cuenta: nada se sale de la pantalla a 112 ni a 125.
//               ⚠️ El `zoom` agranda también `vh` y `vw` (medido: un `100dvh` adentro de `.app` a 1,25 mide 1.015 px en una
//               pantalla de 812), así que lo que ocupa la pantalla entera (el visor de historias, los pop-ups con
//               `max-height:86vh`) se saldría. La copia del CSS (abajo) divide cada `vh`/`vw` por `--ax-z`, el zoom total
//               que vivo.css pone junto al `zoom`
//   · `mudo`  — sin sonidos: el de sonidos.js, los beats de las historias y las publicaciones (beats.js) y el escenario de
//               los Drops (drops_show.js), con un solo interruptor. Ver sonidos.js
// App.jsx pone las clases en la raíz (`.app.ax-dalt`, `.ax-alto`, `.ax-l1`/`.ax-l2`), igual que `.app.calma`.
//
// 🎨 LOS COLORES, SIN FILTRO. La página dice «bien» con el verde agua (#29B298) y «mal», «en vivo» y la marca con el magenta
// (#E41373). Medido con la simulación de Machado (2009), en deuteranopía los dos quedan a 0,08 en OKLab: casi el mismo color.
// Azul y naranja quedan a 0,32 en los tres tipos de daltonismo. Por eso el modo daltónico pasa la familia del verde agua a
// azul y la del magenta y el rojo a naranja, con la MISMA luminosidad (OKLCH: se gira el tono, la L no se toca), así el
// contraste con el fondo queda casi igual.
// ⚠️ Un `filter` en la raíz era una línea, y se descartó: un filtro hace de caja contenedora para todo lo `position:fixed`
// de adentro (la barra de abajo, los pop-ups, el visor de historias) y lo deja pegado a la página en vez de a la pantalla.
// ⚠️ Cambiar `--verde` y `--magenta` no alcanzaba: el CSS trae esos colores escritos a mano ~770 veces. Lo que se hace es
// una COPIA de cada `<style>` de la página con los colores cambiados (con la letra grande, también los `vh` corregidos),
// puesta al final y en el mismo orden, y el original apagado (`disabled`). Una copia y no reglas encima: con reglas encima,
// más específicas, le ganarían a reglas que hoy le ganan a ellas, y la cascada cambiaría. Las hojas que llegan después
// (cada página baja su CSS, el Pase y el Dashboard traen el suyo) se copian al llegar (`MutationObserver`). Sólo se
// cambian valores (colores, `vh`, `opacity`): ninguna regla se borra ni se mueve. Medido en la página publicada a 375 px:
// 7 hojas en 53 ms, el orden de las copias igual al de los originales al bajar la Tienda (4 hojas más), y al apagar todo,
// los estilos calculados vuelven a ser los de antes (salvo lo que estaba animándose).
// ⚠️ Con todo apagado no hay copias ni observador: la página es la de siempre.
// ⚠️ LOS COLORES DEL PAYLOAD NO SE TOCAN. Los de los rangos (comun/rangos.py) y los de los servidores llegan en línea
// (`style`), y CLAUDE.md pide que vivan sólo ahí: escribirlos acá sería otro lugar más donde vive el rango. No hace falta:
// el rango siempre lleva su letra y el servidor su sigla o su escudo, así que su color nunca es lo único que lo dice.
// Tampoco los colores escritos en línea en los .jsx (dibujos SVG, el lienzo de los Drops): son pocos y son dibujo.

import { useEffect, useState } from 'react';

const W = typeof window !== 'undefined' ? window : {};

/** Lo de accesibilidad de `lg:ajustes` (el `AJ` de app.js si está, si no el guardado) */
export function ajustesAx() {
  let aj = W.AJ;
  if (!aj || typeof aj !== 'object') { try { aj = JSON.parse(localStorage.getItem('lg:ajustes') || 'null'); } catch (e) { aj = null; } }
  aj = aj || {};
  return { dalt: !!aj.dalt, alto: !!aj.alto, letra: aj.letra === 1 || aj.letra === 2 ? aj.letra : 0 };
}
/** Las clases de la raíz de la página */
export const clasesAx = (a) => (a.dalt ? ' ax-dalt' : '') + (a.alto ? ' ax-alto' : '') + (a.letra ? ' ax-l' + a.letra : '');

// ── el color, en OKLCH ────────────────────────────────────────────────────────────────────────────────────────────────
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
/** [r, g, b] de 0 a 255 → [L, C, H] */
export function aOklch(r, g, b) {
  const R = lin(r / 255), G = lin(g / 255), B = lin(b / 255);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return [L, Math.hypot(a, bb), ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360];
}
function crudo(L, C, H) {
  const h = (H * Math.PI) / 180, a = C * Math.cos(h), b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
}
/** [L, C, H] → [r, g, b] de 0 a 255. Lo que cae fuera de sRGB pierde croma (nunca luminosidad) hasta entrar */
export function deOklch(L, C, H) {
  const dentro = (x) => x.every((v) => v >= -0.0005 && v <= 1.0005);
  let x = crudo(L, C, H);
  if (!dentro(x)) {
    let lo = 0, hi = C;
    for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (dentro(crudo(L, mid, H))) lo = mid; else hi = mid; }
    x = crudo(L, lo, H);
  }
  return x.map((v) => Math.round(Math.min(1, Math.max(0, gam(Math.min(1, Math.max(0, v))))) * 255));
}

// ── leer y escribir un color del CSS ──────────────────────────────────────────────────────────────────────────────────
// `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, también como `%23` (los SVG adentro de un `url(data:…)`), y `rgb()`/`rgba()`
const RE_COLOR = /(#|%23)([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])|rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})\s*(?:[,/]\s*([\d.]+%?)\s*)?\)/gi;
function leer(m, pre, hex, r, g, b, a) {
  if (hex) {
    let h = hex;
    if (h.length <= 4) h = h.split('').map((c) => c + c).join('');
    return { rgb: [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)), a: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1, pre, hex: true };
  }
  let al = 1;
  if (a != null) al = a.endsWith('%') ? parseFloat(a) / 100 : parseFloat(a);
  return { rgb: [+r, +g, +b], a: Number.isFinite(al) ? al : 1, pre: '', hex: false };
}
const h2 = (n) => n.toString(16).padStart(2, '0').toUpperCase();
function escribir(c, rgb, a) {
  if (c.hex) return c.pre + rgb.map(h2).join('') + (a < 1 ? h2(Math.round(a * 255)) : '');
  return a < 1 ? 'rgba(' + rgb.join(',') + ',' + +a.toFixed(3) + ')' : 'rgb(' + rgb.join(',') + ')';
}
/** Cambia cada color de `txt` con `fn(rgb, alfa)` → `[rgb, alfa]` o null (no se toca) */
function cadaColor(txt, fn) {
  return txt.replace(RE_COLOR, (m, pre, hex, r, g, b, a) => {
    const c = leer(m, pre, hex, r, g, b, a);
    if (c.rgb.some((v) => v > 255)) return m;
    const x = fn(c.rgb, c.a);
    return x ? escribir(c, x[0], x[1]) : m;
  });
}

// ── 🎨 el modo daltónico ──────────────────────────────────────────────────────────────────────────────────────────────
// el verde agua (tono 115–205 en OKLCH; #29B298 es 176) → azul (252); el magenta y el rojo (325–40; #E41373 es 3,
// #E5484D 23) → naranja (48: lejos del dorado de los premios, #F5C542 es 86). Lo casi gris (croma < 0,05) no se toca
export const TONO_BIEN = 252;
export const TONO_MAL = 48;
export function colorDalt(rgb) {
  const [L, C, H] = aOklch(...rgb);
  if (C < 0.05) return null;
  if (H >= 115 && H <= 205) return deOklch(L, C, TONO_BIEN);
  if (H >= 325 || H <= 40) return deOklch(L, C, TONO_MAL);
  return null;
}
export const textoDalt = (txt) => cadaColor(txt, (rgb, a) => { const x = colorDalt(rgb); return x ? [x, a] : null; });

// ── 🔆 el alto contraste ──────────────────────────────────────────────────────────────────────────────────────────────
// Sólo los grises (croma < 0,04) de TEXTO y de BORDE, mirando la propiedad: un gris medio se aleja del lado en que está
// (el de texto sobre blanco, #6E6E6A, se oscurece; el de texto sobre negro, #A5A5A0, se aclara), y lo de texto
// semitransparente sube a 0,9. Los fondos no se tocan: el blanco y el negro ya son los extremos
const ES_TEXTO = /^(color|-webkit-text-fill-color|caret-color|text-decoration-color|fill|--[\w-]*(gris|tinta|tx|texto|gray)[\w-]*)$/i;
const ES_BORDE = /^(border(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-color)?|outline(-color)?|stroke|column-rule(-color)?|--[\w-]*(suave|linea|borde)[\w-]*)$/i;
export function grisAlto(rgb, a, borde) {
  const [L, C] = aOklch(...rgb);
  if (C >= 0.04) return null;
  let L2 = L;
  if (L > 0.3 && L < 0.82) L2 = L < 0.6 ? Math.max(0.18, L - 0.17) : Math.min(0.95, L + 0.13);
  else if (borde && L >= 0.12 && L <= 0.3) L2 = L + 0.17;
  else if (borde && L >= 0.82 && L <= 0.96) L2 = L - 0.2;
  const a2 = a < 1 && a >= 0.3 ? Math.max(a, 0.9) : a;
  if (L2 === L && a2 === a) return null;
  // el gris de vuelta, con su mismo matiz apenas tibio o frío
  const g = Math.round(gam(Math.max(0, Math.min(1, L2 ** 3))) * 255);
  const d = rgb.map((v) => v - Math.round((rgb[0] + rgb[1] + rgb[2]) / 3));
  return [d.map((x) => Math.max(0, Math.min(255, g + x))), a2];
}
// cada declaración `propiedad: valor` (después de `{` o `;`, y que termine en `;` o `}`: así un `a:hover{` no cuenta)
const RE_DECL = /([{;]\s*)(--[\w-]+|-?[a-z][a-z-]*)(\s*:)([^;{}]*)(?=[;}])/gi;
export function textoAlto(txt) {
  return txt.replace(RE_DECL, (m, ant, p, dos, v) => {
    if (/^opacity$/i.test(p)) {
      const n = parseFloat(v);
      return n >= 0.6 && n < 1 && /^\s*[\d.]+\s*(!important)?\s*$/.test(v) ? ant + p + dos + v.replace(/[\d.]+/, '1') : m;
    }
    const tx = ES_TEXTO.test(p), bo = !tx && ES_BORDE.test(p);
    if (!tx && !bo) return m;
    return ant + p + dos + cadaColor(v, (rgb, a) => grisAlto(rgb, a, bo));
  });
}

// ── 🔠 la letra más grande: los `vh`/`vw` divididos por el zoom ─────────────────────────────────────────────────────────
// (sin «lookbehind» en la expresión: el iPhone con iOS 15 no la entiende y no cargaría el módulo entero)
const RE_VP = /([^\w.#-])(-?\d*\.?\d+)(dvh|svh|lvh|vh|dvw|svw|lvw|vw|dvmin|dvmax|vmin|vmax)(?![\w-])/gi;
export const textoLetra = (txt) => txt.replace(RE_VP, (m, ant, n, u) => ant + 'calc(' + n + u + ' / var(--ax-z,1))');

/** El CSS de `txt` en los modos pedidos */
export function transformar(txt, modos) {
  let t = txt;
  if (modos.dalt) t = textoDalt(t);
  if (modos.alto) t = textoAlto(t);
  if (modos.letra) t = textoLetra(t);
  return t;
}

// ── las copias de las hojas ───────────────────────────────────────────────────────────────────────────────────────────
// `pares`: [original, copia] en el orden del documento. Las copias van al final de la raíz de la sombra, en ese mismo
// orden: apagados todos los originales, la cascada entre ellas es la de siempre
const E = { raiz: null, ob: null, pares: [], modos: { dalt: false, alto: false, letra: false }, firma: '', pend: 0 };
const raizSombra = () => { try { const h = document.getElementById('inicio-nuevo'); return h && h.shadowRoot; } catch (e) { return null; } };
const firmaModos = (m) => (m.dalt ? 'd' : '') + (m.alto ? 'a' : '') + (m.letra ? 'l' : '');

function copiar() {
  E.pend = 0;
  const raiz = E.raiz;
  if (!raiz) return;
  const vivos = [...raiz.querySelectorAll('style')].filter((s) => !s.dataset.ax);
  // las que ya no están: su copia se va
  E.pares = E.pares.filter(([o, c]) => { if (vivos.includes(o)) return true; c.remove(); return false; });
  for (const o of vivos) {
    let par = E.pares.find((p) => p[0] === o);
    const txt = o.textContent || '';
    if (!par) {
      const c = document.createElement('style');
      c.dataset.ax = 'copia';
      // en su lugar: antes de la copia del primer original que viene después de este
      const sig = E.pares.find(([x]) => o.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING);
      if (sig) raiz.insertBefore(c, sig[1]); else raiz.appendChild(c);
      par = [o, c];
      E.pares.splice(sig ? E.pares.indexOf(sig) : E.pares.length, 0, par);
    }
    const [, c] = par;
    // se vuelve a copiar sólo si cambió el original o los modos
    if (c.dataset.modos !== E.firma || c._orig !== txt) {
      c.textContent = transformar(txt, E.modos);
      c.dataset.modos = E.firma;
      c._orig = txt;
    }
    // ⚠️ React vuelve a armar la hoja de un <style> suyo cuando cambia su texto, y la hoja nueva nace prendida
    if (!o.disabled) o.disabled = true;
  }
}
const pedir = () => { if (!E.pend) E.pend = (W.requestAnimationFrame || setTimeout)(copiar); };
function esHoja(n) { return n && n.nodeType === 1 && !(n.dataset && n.dataset.ax) && (n.nodeName === 'STYLE' || (n.querySelector && n.querySelector('style'))); }

/** Prende o apaga las copias según los modos (llamado por `useAccesible`) */
export function reescribir(modos) {
  const raiz = raizSombra();
  if (!raiz) return;
  const m = { dalt: !!modos.dalt, alto: !!modos.alto, letra: !!modos.letra };
  const f = firmaModos(m);
  if (!f) {
    if (E.ob) { E.ob.disconnect(); E.ob = null; }
    E.pares.forEach(([o, c]) => { o.disabled = false; c.remove(); });
    E.pares = [];
    E.firma = '';
    return;
  }
  E.raiz = raiz;
  E.modos = m;
  E.firma = f;
  if (!E.ob && W.MutationObserver) {
    E.ob = new MutationObserver((ms) => {
      for (const x of ms) {
        if ((x.target.nodeName === 'STYLE' && !x.target.dataset.ax) || [...x.addedNodes].some(esHoja) || [...x.removedNodes].some(esHoja)) { pedir(); return; }
      }
    });
    E.ob.observe(raiz, { childList: true, subtree: true, characterData: false });
  }
  copiar();
}

/** Las clases de accesibilidad de la raíz, al día con `lg:ajustes` (cuenta.jsx avisa al guardar) */
export function useAccesible() {
  const [a, setA] = useState(ajustesAx);
  useEffect(() => {
    const f = () => setA(ajustesAx());
    W.addEventListener('lg:ajustes', f);
    return () => W.removeEventListener('lg:ajustes', f);
  }, []);
  // (para la copia, la letra es sí o no: cuánto agranda lo dice `--ax-z` en vivo.css)
  const conLetra = !!a.letra;
  useEffect(() => { try { reescribir({ dalt: a.dalt, alto: a.alto, letra: conLetra }); } catch (e) { /* sin copias: la página queda como siempre */ } }, [a.dalt, a.alto, conLetra]);
  return clasesAx(a);
}
