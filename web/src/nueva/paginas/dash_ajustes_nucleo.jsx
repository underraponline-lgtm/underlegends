// 🎛️ AJUSTES, lo que comparten sus partes (28/12/2026): los valores de siempre, guardar sin pisar lo que otro acaba de guardar, dejar algo
// en la barra «Guardar» y la fila con su control. El dibujo es el del artifact (`staff.html`, `aju()`); lo que se guarda es lo mismo que
// guardaba `dashboard.jsx`, por la misma ruta (`dueno/ajuste`), así que lo valida el mismo `ajusteValido()` del Worker.
import { useEffect, useState } from 'react';
import { limpio, siglaDe } from '../../liga.js';
import { Bt, Caja, Fila } from './dash_nucleo.jsx';

export const FACTORES = [0.5, 1, 1.5, 2, 3, 5];
export const NIVELES_AVISO = { poco: 'Lo justo', normal: 'Normal', todo: 'Todo' };
export const NIVELES_VIVO = { poco: ['Lo justo'], normal: ['Normal'], todo: ['Cada batalla'] };
export const DEF_AP = { montos: [50, 100, 250, 500], minutos: 3 };
export const DEF_RIT = { normal: 10, batalla: 2 };
// los de `bot/tiers.py`: los beneficios de un servidor y lo que da cada tier de entrada (`PRESET`)
export const BENEF = [['pagina', 'Su página en Servidores'], ['calendario', 'Sus eventos en el calendario'], ['ligas', 'Sus ligas en Ligas'], ['panel', 'El panel de su dueño'],
  ['suma', 'Suma a la Temporada'], ['competitivo', 'Suma al Competitivo'], ['duelos', 'Sus ligas cuentan como duelos'], ['perfil', 'El bot con su cara']];
export const PRESET = { 1: BENEF.map((x) => x[0]), 2: BENEF.map((x) => x[0]).filter((k) => k !== 'perfil'), 3: ['pagina', 'calendario', 'ligas', 'panel', 'suma'], 4: [] };
export const T4_PIERDE = 'los puntos, el Competitivo y los duelos; sus eventos en el calendario, la campana y Publicaciones; sus ligas, el panel de su dueño, el bot con su cara, los premios del mes, el kit y la invitación';
export const T4_SIGUE = 'el bot adentro, guardando sus anuncios, sus llaves y su gente. Lo que alguien ya ganó ahí no se toca, y su página queda en «También los conocemos»';
export const TIERS_DEF = { nombres: ['Bronce', 'Plata', 'Oro', 'Platino', 'Diamante', 'Maestro', 'Leyenda'],
  sube: [15000, 30000, 50000, 80000, 120000, 180000], baja: [5000, 15000, 25000, 40000, 60000, 90000], juegan: [0, 1, 2, 3, 4, 5, 6] };

const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const corto = (d) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(d || '')); return m ? Number(m[3]) + ' ' + MES[m[2] - 1] : ''; };
export const normN = (s) => String(s || '').normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
export const juntas = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1]);
export const may = (s) => { const x = String(s || ''); return x ? x[0].toUpperCase() + x.slice(1) : ''; };
/** La hora «HH:MM» (del este) como la lee la gente: «11 PM», «1:30 AM» */
export const horaTx = (h) => { const [a, b] = String(h || '').split(':').map(Number); return (a % 12 || 12) + (b ? ':' + String(b).padStart(2, '0') : '') + (a < 12 ? ' AM' : ' PM'); };

// ── guardar ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 🧷 `U.aj` es lo último guardado. La barra guarda varios cambios de corrido y cada uno parte de lo que dejó el anterior: con el `aj` de
// cuando se tocó, el segundo servidor pisaba el tier del primero
const U = { de: null, aj: {} }, OK = new Map(), oyen = new Set();
export const ponAlDia = (aj) => { if (U.de !== aj) { U.de = aj; U.aj = aj; } };
const marca = (k) => { OK.set(k, 1); oyen.forEach((f) => f()); setTimeout(() => { OK.delete(k); oyen.forEach((f) => f()); }, 8000); };
/** Lo llama la cáscara: redibuja cuando una fila pasa a «Guardado» y cuando deja de decirlo */
export function useGuardados() {
  const [, setN] = useState(0);
  useEffect(() => { const f = () => setN((n) => n + 1); oyen.add(f); return () => { oyen.delete(f); }; }, []);
}
/** Guarda un ajuste. `f` es el valor o `(lo de ahora) => valor`; `k`, la fila que va a decir «Guardado» */
export async function guardaAj(D, k, cual, f, listo) {
  const v = typeof f === 'function' ? f(U.aj[cual]) : f, bien = await D.guarda(cual, v, listo);
  if (bien) { U.aj = Object.assign({}, U.aj, { [cual]: v }); marca(k); }
  return bien;
}
/** Deja un cambio en la barra de abajo: `{ k, t, de, a, raw, d, cual, f, listo }`. `raw` es lo que muestra su control mientras tanto */
export const aBarra = (D, x) => D.pendiente(Object.assign({}, x, { guarda: () => guardaAj(D, x.k, x.cual, x.f, x.listo) }));
/** Lo que muestra el control: lo que espera en la barra o lo guardado */
export const pv = (D, k, actual) => { const p = D.pen.find((x) => x.k === k); return p ? p.raw : actual; };
/** Un objeto `{servidor: valor}` con uno cambiado (`undefined` lo saca). `nada`: qué se manda cuando queda vacío */
export const conSv = (sv, v, nada) => (o) => { const n = Object.assign({}, o || {}); if (v === undefined) delete n[sv]; else n[sv] = v; return !Object.keys(n).length && nada === null ? null : n; };

/** La fila de un ajuste, con su «Sin guardar» o su «Guardado» */
export const F = ({ D, k, t, d, children }) => <Fila t={t} d={d} est={D.pen.some((p) => p.k === k) ? 'pen' : OK.has(k) ? 'ok' : ''}>{children}</Fila>;
export const Nada = ({ children }) => <ul className="sf-fs"><li><div><span>{children}</span></div></li></ul>;
/** Lo que se abre debajo de sus filas (`ajustes/llaves/fondos`…): se trae a la vista y se cierra */
export function Abierta({ t, cerrar, children }) {
  const [e, setE] = useState(null);
  useEffect(() => { if (e && e.scrollIntoView) e.scrollIntoView({ block: 'nearest' }); }, [e]);
  return <div ref={setE}><Caja t={t}>{children}<div className="sf-bs"><Bt k="f" onClick={cerrar}>Cerrar</Bt></div></Caja></div>;
}

// ── los servidores ───────────────────────────────────────────────────────────────────────────────────────────────────────────
export const filaDe = (D, sv) => (((D.d.tiers || {}).servidores || []).find((x) => x.sv === sv)) || null;
export const tierDe = (D, sv) => { const x = filaDe(D, sv); return (D.aj.tiers || {})[sv] || (x && x.tier) || 0; };
/** Los servidores donde se sabe del bot en vivo: los mismos de siempre (`svsDe()` de dashboard.jsx) */
export const svsVivo = (D) => { const c = D.d.chat || {}; return [...new Set([...(c.generales || []).map((x) => x.sv), ...Object.keys(c.admin || {}), ...Object.keys(D.aj.en_vivo || {})])].sort(); };
/** Todos, por tier y por puntos: el orden de la fila de logos */
export const todosSv = (D) => {
  const xs = [...new Set([...((D.d.tiers || {}).servidores || []).map((x) => x.sv), ...svsVivo(D)])], p = (s) => (filaDe(D, s) || {}).puntos || 0;
  return xs.sort((a, b) => (tierDe(D, a) || 9) - (tierDe(D, b) || 9) || p(b) - p(a) || siglaDe(a).localeCompare(siglaDe(b)));
};
export const nomDe = (D, sv) => limpio((filaDe(D, sv) || {}).nombre || ((D.liga.svs || {})[sv] || {}).nombre || '') || siglaDe(sv);
export const prendido = (D, sv) => { const v = D.aj.en_vivo || {}, a = (D.d.chat || {}).admin || {}; return v[sv] !== false && (!!a[sv] || v[sv] === true); };
export const niveles = (D) => (D.d.chat || {}).niveles || NIVELES_VIVO;
/** El nombre de una cuenta por su número, si está en la Lista */
export const nomId = (D, id) => { const p = ((D.d.roles || {}).dir || []).find((x) => x[2] === String(id)); return p ? limpio(p[1]) : ''; };
export const claveDeId = (D, id) => { const p = ((D.d.roles || {}).dir || []).find((x) => x[2] === String(id)); return p ? p[0] : ''; };
