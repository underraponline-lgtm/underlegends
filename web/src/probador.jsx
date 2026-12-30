// 🔎 LOS PROBADORES DE LA PÁGINA (26/12/2026). Dlx: «eso de los beta testers dame la opción para añadirlo a mi dashboard». A quien él
// (o un admin) añadió, mientras su grupo está abierto, la página le da tareas de a una y le pregunta si pudo. La regla y lo que se
// guarda: bot/probadores.js. El Dashboard: dash_probadores.jsx. La barra: probador_barra.jsx, que sólo se baja quien la necesita.
//
// ⚡ SIN UN PEDIDO MÁS: tu estado viene en `/api/avisos/racha` (`prob`), que la página ya pide si entraste. Sin él, acá no pasa nada.
import { Suspense, lazy } from 'react';
import { useRacha } from './racha.js';

const W = typeof window !== 'undefined' ? window : {};
const Barra = lazy(() => import('./probador_barra.jsx').then((m) => ({ default: m.BarraProbador })));

/**
 * 🚪 EL ENGANCHE PARA LA VERSIÓN NUEVA: ¿a esta persona se le muestra lo que todavía no es de todos? Añadida, aceptó, no se salió y su
 * grupo está abierto. Es sólo para DIBUJAR: el dato que no sea de todos lo cuida el Worker con su `esProbador()`.
 */
export function esProbador() {
  const p = W.RACHA && W.RACHA.prob;
  return !!p && (p.e === 'va' || p.e === 'listo');
}

// 🔗 el enlace de la invitación (`?probar=1`). Se recuerda en esta pestaña: entrar con Discord sale de la página y vuelve sin él
const INV = 'lg:probar';
export const vinoAProbar = (() => {
  try {
    // quien vuelve a abrir la invitación quiere verla, aunque antes la haya cerrado
    if (/[?&]probar=1(&|$)/.test(W.__lgAbrio || W.location.search || '')) { sessionStorage.setItem(INV, '1'); localStorage.removeItem('lg:prob-cerro'); }
    return sessionStorage.getItem(INV) === '1';
  } catch (e) { return false; }
})();

/** La barra, si hay algo que decirle a quien mira: su tarea, la invitación, o cómo entrar a quien abrió el enlace sin su cuenta. */
export function Probador({ dc, pag }) {
  const r = useRacha(!!dc);
  const p = r && r.prob;
  // sin la invitación en la mano, al que se salió, le falta verificarse o todavía no le toca no se le dice nada
  const sirve = p && (p.e === 'invitado' || p.e === 'va' || p.e === 'listo') ? p : vinoAProbar ? (dc ? (r ? p || { e: 'otro' } : null) : { e: 'entrar' }) : null;
  return sirve ? <Suspense fallback={null}><Barra p={sirve} pag={pag} /></Suspense> : null;
}
