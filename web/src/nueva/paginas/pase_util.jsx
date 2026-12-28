// Lo que comparten las partes del Pase en la página nueva: tu Pase leído como lo lee la de hoy, los premios en palabras
// de la página nueva, y los textos de fecha.
//
// ⚠️ LOS DATOS SON LOS DE HOY: `/api/avisos/pase` (lo tuyo: `usePase()`) y `/api/avisos/pases` (lo público: niveles,
// premios, umbrales y el Salón: `usePases()`), los dos de web/src/pase.js. La página no calcula ningún nivel ni premio.
// ⚠️ NO SE IMPORTA `../../pase.jsx`: inyecta el CSS de la página de hoy, que usa el mismo prefijo `ps-`. Por eso aquí el
// prefijo es `pz-`. Sí se importan las piezas sin CSS: `pase.js`, `pase_iconos.jsx` y la lista de paradas de `pase_gira.jsx`.
// Copiado en chico de `Pase` de web/src/pase.jsx (no está exportado): cómo se arma `cfg`, `libres`, `prem` y `tiene`.
import { useEffect, useState } from 'react';
import { DUENO, num } from '../../liga.js';
import { avance, multAhora, usePase, usePases } from '../../pase.js';
import { useModsEstado } from '../../mods.js';
import { NIVEL_PRUEBA_MAX, conNivelDePrueba } from '../../mods_vistas.js';
import { premioCorto, premioLargo } from '../../pase_iconos.jsx';
import { RZ } from '../../tienda_rz.js';
import { RAREZAS } from './tienda_util.jsx';
import { Objeto } from '../../pase_objetos.jsx';

export const W = typeof window !== 'undefined' ? window : {};
export const xp = (n) => num(Math.max(0, Math.round(Number(n) || 0)));

// las palabras de hoy, en las de la página nueva: «tarjeta» y las rarezas con su nombre de ahora
const CAMBIOS = [[/\bcartas\b/g, 'tarjetas'], [/\bcarta\b/g, 'tarjeta'], [/\bCarta\b/g, 'Tarjeta'], [/Dragón Drop/g, 'Drop'], [/usando el bot o jugando un evento/g, 'usando el bot o compitiendo'], [/jugando un evento/g, 'compitiendo'], [/mientras se juegan/g, 'mientras van en vivo']]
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
  // 🧪 Mods, Probar: «El Pase en otro nivel», sólo el dueño. Es una vista: cobrar sigue preguntándole al servidor, que sabe tu nivel de verdad
  const Mo = useModsEstado(), dePrueba = dc && String(dc.id) === DUENO && Mo.pase ? Math.max(1, Math.min(NIVEL_PRUEBA_MAX, Number(Mo.paseN) || 1)) : 0;
  const P1 = dc && P0 && P0.listo ? P0 : null, P = P1 && dePrueba ? conNivelDePrueba(P1, dePrueba, !!Mo.paseP, pub && pub.cfg) : P1;
  const miembro = !!(P && P.miembro);
  const cfg = (pub && pub.cfg) || (P ? { premios: P.premios, niveles: P.niveles, temp: P.temp, premium: P.fila_premium } : {});
  const libres = cfg.premios || [];
  const prem = (P && P.fila_premium && P.fila_premium.length ? P.fila_premium : cfg.premium) || [];
  const N = libres.length || cfg.niveles || 50;
  const tiene = !!(P && P.premium && (P.premium.hasta == null || ahora < P.premium.hasta));
  const estado = !dc ? 'sin' : P0 === undefined ? 'carga' : P0 && P0.sinSesion ? 'vencida' : !P0 ? 'mal' : !P0.listo ? 'espera' : !miembro ? 'afuera' : 'ok';
  return { P0, P, pub, cfg, miembro, nivel: miembro ? P.nivel : 0, N, libres, prem, tiene, a: miembro ? avance(P) : null,
    doble: miembro ? multAhora(P, ahora).doble : null, temp: (P && P.temp) || cfg.temp || '', estado, ahora, dePrueba, pruebaPrem: !!Mo.paseP };
}

/** «3 h», «2 d 4 h», «12 min» */
export function falta(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600);
  return d ? d + ' d ' + h + ' h' : h ? h + ' h' : Math.max(1, Math.floor(s / 60)) + ' min';
}

// ── la gira, como la dibuja la maqueta (27/12/2026) ──
// Un premio se nombra `[tipo, valor]`. Los tipos son los de hoy (`cfg.premios` y `cfg.premium`); «llave» se llama «brillo».
// Después del último nivel viene el Cielo: cada nivel da un Drop y, cada `cielo[1]`, además un cofre.
export const TOPE = 60;
export const PARADAS = [
  { k: 'plaza', n: 'La plaza', c: '#29B298', f: '#0B1A16' }, { k: 'bar', n: 'El bar', c: '#FF4F93', f: '#1C0A12' },
  { k: 'club', n: 'El club', c: '#9B5CFF', f: '#130A24' }, { k: 'teatro', n: 'El teatro', c: '#FF5A4F', f: '#1E0A0A' },
  { k: 'estadio', n: 'El estadio', c: '#F5C542', f: '#1A1506' }, { k: 'cielo', n: 'El Cielo', c: '#8FD8FF', f: '#0c1a38' },
];
/** El premio del nivel `n` en la fila `f` (`'g'` gratis, `'p'` Premium): `{ i: [tipo, valor], p: el de hoy o null, pts }` */
export function premioDe(M, n, f) {
  const { libres, prem, N, cfg } = M;
  if (n > N) {
    const cada = cfg && cfg.cielo ? cfg.cielo[1] : 0;
    if (f === 'p') return { i: ['nada', ''], p: null, pts: 0 };
    return { i: cada > 0 && (n - N) % cada === 0 ? ['cofre', String((cfg.cielo && cfg.cielo[2]) || 0)] : ['drop', ''], p: null, pts: 0, cielo: true };
  }
  const p = f === 'p' ? prem.find((x) => x[0] === n) : libres[n - 1];
  if (!p) return { i: ['', ''], p: null, pts: 0 };
  const t = p[2] === 'llave' ? 'brillo' : p[2] || '';
  return { i: [t, t ? p[3] || '' : ''], p, pts: p[1] || 0 };
}
/** Cómo se llama y qué es un premio: `[nombre, explicación]`. Los textos son los de la maqueta */
export function prDe(x, M) {
  const [t, v] = x.i;
  const cofre = (M.P && M.P.cielo && M.P.cielo.nombre) || (M.cfg && M.cfg.cielo_cofre) || 'Un cofre';
  const T = {
    '': [num(x.pts || 150) + ' Puntos', 'Se gastan en la Tienda.'],
    brillo: ['Brillo en las llaves', 'Cuando compites, tu tarjeta brilla en la llave del evento.'],
    tarjeta: ['Tu tarjeta de ' + (v || 'Temporada'), 'La primera de tus cuatro tarjetas. Se actualiza sola con cada evento.'],
    insignia: ['Insignia ' + v, 'Se ve en tu perfil y en tu colección.'],
    titulo: ['Título «' + v + '»', 'Va en tu tarjeta, en lugar de la etiqueta de siempre.'],
    color: v === 'elegir' ? ['El color de tu nombre', 'Eliges el que quieras. Se ve en toda la página.'] : ['Tu nombre en dorado', 'Se ve en toda la página.'],
    drop: ['Un Dragón Drop', 'Un huevo para abrir: trae algo de la Tienda.'],
    cofre: [cofre, 'Además del Drop de ese nivel.'],
    nada: ['Sólo la fila gratis', 'En el Cielo las dos filas ganan lo mismo.'],
    caja: v === '50' ? ['Caja del Campeón', 'Trae un Legendario seguro y 5.000 Puntos.'] : ['Caja con 3 drops', 'Los tres salen de Épico o mejor. Y 2.000 Puntos.'],
    marco: ['Marco ' + v, 'Así se ve puesto. Sirve para tus cuatro tarjetas.'],
    reaccion: ['Reacción ' + v, 'Para responder en las publicaciones. Sale pronto.'],
    fondo: v === 'perfil' ? ['Fondo de tu perfil', 'La portada que ven al entrar a tu perfil.'] : ['Fondo de tu página', 'Cambia el fondo de toda la página para ti.'],
    emblema: ['Emblema Premium', 'Al lado de tu nombre. Sale pronto.'],
    carta: ['Tarjeta edición Premium', 'Tu tarjeta en magenta y negro, con borde de oro. Sale pronto.'],
  };
  return T[t] || T[''];
}
/** La dirección de una imagen de la maqueta en el R2 público (`web/<nombre>.webp`), o `''` */
export const img = (liga, n) => { const r2 = liga && liga.d && liga.d.r2; return r2 ? r2 + '/web/' + n + '.webp' : ''; };
/** La calcomanía de un premio: el huevo o el cofre, o el objeto de hoy */
export function Calco({ liga, x }) {
  const [t, v] = x.i;
  const k = t === 'drop' ? 'dr-drop' : t === 'star' ? 'dr-star' : t === 'nido' ? 'dr-nido' : t === 'cofre' ? 'dr-c' + (Number(v) || 0) : '';
  if (k) return <img className="ps-ve" src={img(liga, k)} alt="" width="300" height="300" loading="lazy" />;
  if (t === 'nada') return <Objeto tipo="pdt" gris />;
  return <Objeto p={x.p || [0, 0, '', '']} />;
}
/**
 * La cuenta de la gira para quien mira: `{ con, niv, nivT, frac, falta, pend, cielo }`. `nivT` cuenta los niveles del
 * Cielo; `pend`: los del Cielo que alcanzaste y no cobraste (lo único del Pase que se cobra a mano).
 */
export function cuenta(M) {
  const { P, miembro, nivel, N, a } = M;
  const Z = miembro && P && P.cielo && nivel >= N ? P.cielo : null;
  const nivT = miembro ? Math.min(TOPE, nivel + (Z ? Z.n : 0)) : 0;
  const frac = !miembro ? 0 : nivel < N ? (a ? a.lleva / a.de : 0) : Z && Z.de ? Math.min(1, Z.lleva / Z.de) : 1;
  const falta = !miembro ? 0 : nivel < N ? (a ? a.falta : 0) : Z ? Math.max(0, Z.de - Z.lleva) : 0;
  return { con: miembro, niv: nivel, nivT, frac, falta, pend: Z ? Math.max(0, Z.pendientes || 0) : 0, cielo: Z };
}
/** Cómo está el premio de un nivel: `'ya'` (lo alcanzaste y falta cobrarlo: sólo el Cielo), `'ok'` (es tuyo) o `'no'` */
export function estadoDe(M, n, f) {
  const Q = cuenta(M);
  if (!Q.con || n > Q.nivT) return 'no';
  if (n > M.N) return f === 'p' ? 'no' : Q.cielo && (Q.cielo.cobrados || []).indexOf(n - M.N) < 0 ? 'ya' : 'ok';
  return f === 'g' || M.tiene ? 'ok' : 'no';
}
