// Lo que comparten las partes del Pase en la página nueva: tu Pase leído como lo lee la de hoy, los premios en palabras
// de la página nueva, y los textos de fecha.
//
// ⚠️ LOS DATOS SON LOS DE HOY: `/api/avisos/pase` (lo tuyo: `usePase()`) y `/api/avisos/pases` (lo público: niveles,
// premios, umbrales y el Salón: `usePases()`), los dos de web/src/pase.js. La página no calcula ningún nivel ni premio.
// ⚠️ NO SE IMPORTA `../../pase.jsx`: inyecta el CSS de la página de hoy, que usa el mismo prefijo `ps-`. Por eso aquí el
// prefijo es `pz-`. Sí se importan las piezas sin CSS: `pase.js`, `pase_iconos.jsx` y la lista de paradas de `pase_gira.jsx`.
// Copiado en chico de `Pase` de web/src/pase.jsx (no está exportado): cómo se arma `cfg`, `libres`, `prem` y `tiene`.
import { useEffect, useState } from 'react';
import { num } from '../../liga.js';
import { avance, multAhora, usePase, usePases } from '../../pase.js';
import { premioCorto, premioLargo } from '../../pase_iconos.jsx';
import { RZ } from '../../tienda_rz.js';
import { RAREZAS } from './tienda_util.jsx';

export const W = typeof window !== 'undefined' ? window : {};
export const xp = (n) => num(Math.max(0, Math.round(Number(n) || 0)));

// las palabras de hoy, en las de la página nueva: «tarjeta» y las rarezas con su nombre de ahora
const CAMBIOS = [[/\bcartas\b/g, 'tarjetas'], [/\bcarta\b/g, 'tarjeta'], [/\bCarta\b/g, 'Tarjeta'], [/Dragón Drop/g, 'Drop']]
  .concat(RZ.map((r, i) => [new RegExp(r[0], 'g'), RAREZAS[i]]).reverse());
export const enNuevo = (s) => CAMBIOS.reduce((t, c) => t.replace(c[0], c[1]), String(s || ''));
/** Lo que da un nivel, en una frase. `prem`: de la fila Premium */
export const premio = (p, prem) => (p ? enNuevo(premioLargo(p, !!prem)) : '');
/** Lo mismo, en una o dos palabras */
export const premioChico = (p, prem) => (p ? enNuevo(premioCorto(p, !!prem)) : '');

/**
 * Todo lo del Pase de quien mira, ya ordenado: `{ P0, P, pub, cfg, miembro, nivel, N, libres, prem, tiene, a, doble, temp, estado }`.
 * `estado`: `'sin'` (sin cuenta), `'carga'`, `'vencida'`, `'mal'`, `'espera'` (el Pase todavía no arrancó), `'afuera'` (falta verificarse) o `'ok'`.
 */
export function useMiPase(dc) {
  const P0 = usePase(!!dc, true);
  const pub = usePases();
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) setAhora(Date.now()); }, 30000); return () => clearInterval(t); }, []);
  const P = dc && P0 && P0.listo ? P0 : null;
  const miembro = !!(P && P.miembro);
  const cfg = (pub && pub.cfg) || (P ? { premios: P.premios, niveles: P.niveles, temp: P.temp, premium: P.fila_premium } : {});
  const libres = cfg.premios || [];
  const prem = (P && P.fila_premium && P.fila_premium.length ? P.fila_premium : cfg.premium) || [];
  const N = libres.length || cfg.niveles || 50;
  const tiene = !!(P && P.premium && (P.premium.hasta == null || ahora < P.premium.hasta));
  const estado = !dc ? 'sin' : P0 === undefined ? 'carga' : P0 && P0.sinSesion ? 'vencida' : !P0 ? 'mal' : !P0.listo ? 'espera' : !miembro ? 'afuera' : 'ok';
  return { P0, P, pub, cfg, miembro, nivel: miembro ? P.nivel : 0, N, libres, prem, tiene, a: miembro ? avance(P) : null,
    doble: miembro ? multAhora(P, ahora).doble : null, temp: (P && P.temp) || cfg.temp || '', estado, ahora };
}

/** «3 h», «2 d 4 h», «12 min» */
export function falta(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600);
  return d ? d + ' d ' + h + ' h' : h ? h + ' h' : Math.max(1, Math.floor(s / 60)) + ' min';
}
