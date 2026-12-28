// ⚙️ LOS AJUSTES DE LA PÁGINA NUEVA QUE SÓLO VALEN EN ESTE DISPOSITIVO: cómo se lee y se toca, dónde va la radio, qué sale en
// el Lobby y los colores de quien la personaliza. Los de siempre (letra, contraste, movimiento, hora) siguen en `lg:ajustes`.
// Se guardan en `lg:ajx`; quien los usa se entera por el aviso `lg:ajx`. Sin nada guardado, la página es la de todos.
import { useEffect, useState } from 'react';

const W = typeof window !== 'undefined' ? window : {};
const LL = 'lg:ajx';
let AX = null;
export function ajx() {
  if (!AX) { try { AX = JSON.parse(localStorage.getItem(LL) || 'null') || {}; } catch (e) { AX = {}; } }
  return AX;
}
/** Cambia uno o más; `undefined` lo devuelve a lo de siempre */
export function ponAjx(c) {
  AX = Object.assign({}, ajx(), c);
  Object.keys(AX).forEach((k) => { if (AX[k] === undefined || AX[k] === false || AX[k] === '') delete AX[k]; });
  try { if (Object.keys(AX).length) localStorage.setItem(LL, JSON.stringify(AX)); else localStorage.removeItem(LL); } catch (e) { /* vale para ahora */ }
  W.dispatchEvent(new Event(LL));
}
export function useAjx() {
  const [, pinta] = useState(0);
  useEffect(() => { const f = () => pinta((n) => n + 1); W.addEventListener(LL, f); return () => W.removeEventListener(LL, f); }, []);
  return ajx();
}

/** ¿Los videos pueden empezar solos? Por defecto, sólo sin datos del teléfono; con «Gastar menos internet», nunca */
export function videosSolos() {
  const x = ajx(), c = typeof navigator !== 'undefined' ? navigator.connection : null;
  if (x.datos || x.solos === 'no') return false;
  return x.solos === 'si' || !(c && (c.type === 'cellular' || c.saveData));
}

// ── los colores: el tono es libre, la luz la pone la página, así la letra blanca (o la negra) siempre se lee encima ──
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const lch = (L, C, H) => {
  const h = (H * Math.PI) / 180, a = C * Math.cos(h), b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
};
const hex = (v) => '#' + v.map((c) => Math.round(gam(Math.min(1, Math.max(0, c))) * 255).toString(16).padStart(2, '0')).join('');
const lum = (x) => { const v = [1, 3, 5].map((i) => lin(parseInt(x.slice(i, i + 2), 16) / 255)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const con = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const HECHOS = {};
/** El tono `h` (0 a 359) como color `m` (principal, con letra blanca) o `v` (de apoyo, con letra negra); -1 es el de la Liga */
export function tono(h, k) {
  if (typeof h === 'string') return h;                 // el de un tema: su color ya está medido
  if (h == null || h < 0) return k === 'm' ? '#e41373' : '#29b298';
  if (HECHOS[k + h]) return HECHOS[k + h];
  let L = k === 'm' ? 0.6 : 0.74, C = k === 'm' ? 0.22 : 0.15;
  for (let i = 0; i < 60; i++) {
    let v = lch(L, C, h);
    while (C > 0.01 && v.some((c) => c < -0.001 || c > 1.001)) { C -= 0.005; v = lch(L, C, h); }
    const x = hex(v);
    if (k === 'm' ? con(x, '#ffffff') >= 4.6 : con(x, '#04110e') >= 7) return (HECHOS[k + h] = x);
    L += k === 'm' ? -0.01 : 0.01;
  }
  return tono(-1, k);
}
export const FONDOS = [['Liso', ''], ['Plaza', 'ia-plaza'], ['Callejón', 'ia-callejon'], ['Estudio', 'ia-estudio'], ['Metro', 'ia-metro'], ['Lluvia', 'ia-lluvia']];

/** 🎨 El tema de cada servidor: principal, de apoyo, su escena en R2 y cómo se llama. El del servidor que representas es gratis */
export const TEMAS = {
  DRA: ['#5165f1', '#40cbe4', 'ev-DRA', 'El sótano'], FFA: ['#9648f2', '#fe8cc5', 'ev-FFA', 'La terraza'], SR: ['#cb4b00', '#efa810', 'ev-SNK', 'El anfiteatro'],
  DDF: ['#7e55f0', '#41c8f6', 'ev-DDF', 'La grieta'], FRZ: ['#00827f', '#6ac9ce', 'ev-FRZ', 'La cueva de hielo'], URBF: ['#b95900', '#d6b610', 'ev-URB', 'El skatepark'],
  ACAD: ['#9f6731', '#d9b255', 'ev-LCW', 'La biblioteca'], CH: ['#a0680a', '#e1b00a', 'ev-CYH', 'La esquina'], UFLUC: ['#cf2d9a', '#f2a359', 'ev-UFL', 'El castillo'],
  LKR: ['#256bf7', '#2ccceb', 'ev-LKR', 'La selva'], FDS: ['#9751d7', '#db9de5', 'ev-FDS', 'Tras el telón'], WOF: ['#e22724', '#f79e75', 'ev-WOF', 'La sala del mundo'],
  DDS: ['#d73366', '#e8a587', 'ev-DDS', 'El club'], FVS: ['#6f747b', '#bdb8a2', 'ev-FVS', 'El museo'], CEU: ['#0778c2', '#e4ad3c', 'ev-CEU', 'El faro'],
  SGR: ['#5f7e05', '#9bcb00', 'ev-SGR', 'La cabina de oro'], DW: ['#018634', '#c9bb05', 'ev-DNW', 'La refinería'], CHZ: ['#5b7e1c', '#b8bc88', 'ev-CHZ', 'El tablero'],
  FFS: ['#6960e8', '#3bcddc', 'ev-FFS', 'La cabina'], FMS: ['#077ab8', '#2ccceb', 'ev-FMS', 'La arena'], FRE: ['#976d01', '#d6b529', 'ev-FRE', 'El gran escenario'],
};

/** Las clases y las variables que lleva la raíz de la página */
export const clasesAjx = (x) => ['ancha', 'liso', 'sub', 'grande'].filter((k) => x[k]).map((k) => ' ax-' + k).join('');
export function estiloAjx(x, r2) {
  const o = {};
  if (x.m != null) o['--m'] = tono(x.m, 'm');
  if (x.v != null) o['--v'] = tono(x.v, 'v');
  const f = x.f && !x.datos && FONDOS[x.f] ? FONDOS[x.f][1] : '';
  if (f && r2) o.background = 'linear-gradient(rgba(5,5,8,.72),rgba(5,5,8,.86)),url("' + r2 + '/web/' + f + '.webp") center/cover fixed #030304';
  return Object.keys(o).length ? o : undefined;
}
