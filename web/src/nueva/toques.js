// 🧭 LOS TRES TOQUES: el tutorial corto de la página nueva (Dlx, 29/12/2026: «un tutorial muy bueno… que no seamos muy pesados, pero que
// la gente entienda»). Lo que se dibuja vive en `toques.jsx`, que se baja sólo si hace falta; aquí, lo que se pregunta siempre.
//
// 🔑 POR QUÉ ES TAN CORTO: medido por otros en miles de recorridos, los de 3 pasos se terminan 7 de cada 10 veces y los de 7 o más, 1 de
// cada 6; y los que la persona abre se terminan el doble que los que saltan solos. Por eso: se OFRECE en una franja que no tapa nada,
// son tres, cada uno se hace tocando la cosa de verdad, y siempre hay «Siguiente» y «Saltar».
//
// El estado va con el del tutorial de siempre (`lg:tuto`, que viaja con la cuenta): `tres: { p: en qué paso quedó, e: '' | 'fin' | 'no' }`
import { tuto, tutoPoner } from '../primera.js';

const W = typeof window !== 'undefined' ? window : {};
const PIDE = 'lg:toques';
//: hasta cuándo se le ofrece también a quien ya venía: es otra página, y tampoco la conoce
const HASTA = Date.UTC(2027, 1, 1, 5);

export const estado = () => { const T = tuto(); return T ? T.tres || {} : null; };
export const guarda = (x) => { const e = estado(); if (e) tutoPoner({ tres: Object.assign({}, e, x) }); };
/** ¿Falta ofrecérselo? A quien llega por primera vez y, el primer mes, a todos */
export const faltan = () => { const T = tuto(), e = estado(); return !!e && !e.e && (!!T.nuevo || Date.now() < HASTA); };
/** Lo pidieron (la Guía, la misión «Haz el tutorial corto»): empieza en cuanto esté el Lobby delante */
export function pedirToques() {
  try { sessionStorage.setItem(PIDE, '1'); } catch (e) { /* no se acuerda si recarga */ }
  try { W.dispatchEvent(new Event(PIDE)); } catch (e) { /* nada */ }
}
export function pedido(borra) {
  try { const x = sessionStorage.getItem(PIDE) === '1'; if (borra) sessionStorage.removeItem(PIDE); return x; } catch (e) { return false; }
}
