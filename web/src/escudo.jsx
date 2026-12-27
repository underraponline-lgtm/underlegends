// 🛡️ EL ESCUDO ARMADO DE UNA CREW (Dlx, 29/10/2026, al remake de las crews: «Me gusta todo»). Forma, símbolo y dos
// colores de un catálogo fijo: `esc:forma.simbolo.aaaaaa.bbbbbb`, guardado donde va el logo. Lo valida `escudoOk()` de
// bot/crews.js. Las piezas viven en bot/escudo_piezas.js (26/12/2026): si se agrega una, sólo ahí.
//
// 🧩 MÁS PIEZAS (Dlx, 16/11/2026: «crea más variaciones en los crews… da más variaciones para personalizados», y a la
// maqueta, «Sí, todo»): 8 formas, 21 símbolos (uno es la SIGLA de la crew), 16 colores, la DIVISIÓN del campo con un
// tercer color y el BORDE. El código largo es `esc:forma.simb.a.b.division.borde.c[.SIGLA]`; un escudo liso de borde
// fino se sigue guardando con el código corto, así que los de antes no cambian ni un píxel. La sigla la pone el objeto
// (`conSigla()` de bot/crews.js): la página manda el escudo sin ella.
//
// ⚠️ Una crew sin logo no lleva iniciales: lleva un escudo sacado de su nombre (`delNombre()`), siempre el mismo. Kraut y
// Fiore (2014): los grupos con logo sobreviven más, y sólo 3 de las 29 crews tenían uno. ⚠️ `delNombre()` elige SÓLO entre
// las piezas de antes (`*_ANTES`): si eligiera entre todas, a cada crew sin logo le cambiaría el escudo.

import { useId } from 'react';

import { BORDES, COLORES, DIVISIONES, FORMAS, NOMBRE_BORDE, NOMBRE_DIVISION, NOMBRE_FORMA, NOMBRE_SIMBOLO, SIMBOLOS, conHuecos, dibujoNuevo, escribirPiezas,
  esNuevo, esTrazo, leerPiezas, piezasHoy } from '../../bot/escudo_piezas.js';

export { BORDES, COLORES, DIVISIONES, FORMAS, NOMBRE_BORDE, NOMBRE_DIVISION, NOMBRE_FORMA, NOMBRE_SIMBOLO, SIMBOLOS, esTrazo, piezasHoy };

// las de antes de la tanda del 16/11/2026: de acá sale `delNombre()`
const FORMAS_ANTES = ['escudo', 'circulo', 'hexagono', 'rombo'];
const SIMBOLOS_ANTES = ['corona', 'micro', 'llama', 'rayo', 'estrella', 'calavera', 'diamante', 'ojo', 'puno', 'alas'];
const COLORES_ANTES = COLORES.slice(0, 10);

/** `{forma, simb, a, b, div, borde, c, sigla, …extras}` de un logo `esc:…`, o `null` si no es uno. */
export const leerEscudo = leerPiezas;
/** El código para guardar. Sin la sigla: la pone el objeto. */
export const codigoEscudo = escribirPiezas;

function hash(s) {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
/** El escudo de una crew sin logo: sale del nombre, así que es siempre el mismo. ⚠️ `>>>` y no `>>`: con `>>` el
 *  índice sale negativo y el símbolo, `undefined`. */
export function delNombre(nombre) {
  const h = hash(String(nombre || '').toLowerCase().trim());
  const e = { forma: FORMAS_ANTES[h % FORMAS_ANTES.length], simb: SIMBOLOS_ANTES[(h >>> 3) % SIMBOLOS_ANTES.length],
    a: COLORES_ANTES[(h >>> 7) % COLORES_ANTES.length], b: COLORES_ANTES[(h >>> 11) % COLORES_ANTES.length], div: 'liso', borde: 'fino', sigla: '' };
  if (e.b === e.a) e.b = e.a === 'f6f6f6' ? '0e0e10' : 'f6f6f6';
  e.c = e.b;
  return e;
}

/** El escudo dibujado. `e`: lo de `leerEscudo()`. Ocupa la caja que le den (100 × 100 de viewBox). `sigla`: la que se ve
 *  mientras se arma (la del código manda cuando ya está guardado). */
export function Escudo({ e, titulo, sigla }) {
  const id = 'esc' + useId().replace(/[^a-zA-Z0-9]/g, '');
  // 🧩 lo de la tanda del 26/12/2026 (textura, segundo símbolo, tamaño, giro, adorno…) sale de un solo dibujo, el de
  // bot/escudo_piezas.js; un escudo de antes sigue acá abajo, sin cambiar ni un píxel. Son piezas de la Liga y la sigla
  // va escapada: no hay texto de nadie adentro
  if (esNuevo(e)) {
    return <svg className="cw-esc" viewBox="0 0 100 100" role={titulo ? 'img' : undefined} aria-label={titulo || undefined} aria-hidden={titulo ? undefined : 'true'}
      dangerouslySetInnerHTML={{ __html: dibujoNuevo(e, sigla, id) }} />;
  }
  const trazo = esTrazo(e.simb);
  const div = DIVISIONES[e.div || 'liso'];
  const c = '#' + (e.c || e.b);
  const borde = e.borde || 'fino';
  const txt = String(e.sigla || sigla || '').slice(0, 4);
  const tam = txt.length <= 2 ? 36 : txt.length === 3 ? 29 : 23;
  return (
    <svg className="cw-esc" viewBox="0 0 100 100" role={titulo ? 'img' : undefined} aria-label={titulo || undefined} aria-hidden={titulo ? undefined : 'true'}>
      {div ? <defs><clipPath id={id}><path d={FORMAS[e.forma]} /></clipPath></defs> : null}
      <path d={FORMAS[e.forma]} fill={'#' + e.a} />
      {div ? <path d={div} fill={c} clipPath={'url(#' + id + ')'} /> : null}
      <path d={FORMAS[e.forma]} fill="none" stroke="#030304" strokeWidth={borde === 'grueso' ? 8 : 4} strokeLinejoin="round" />
      {borde === 'doble' ? <path d={FORMAS[e.forma]} fill="none" stroke={c} strokeWidth="3" strokeLinejoin="round"
        transform="translate(50 50) scale(0.84) translate(-50 -50)" /> : null}
      {e.simb === 'sigla' ? (
        <text x="50" y="50" dy="0.35em" textAnchor="middle" fontSize={tam} fontWeight="900" fill={'#' + e.b} stroke="#030304"
          strokeWidth="2" paintOrder="stroke" style={{ fontFamily: 'inherit', letterSpacing: '-0.02em' }}>{txt || '?'}</text>
      ) : (
        <path d={SIMBOLOS[e.simb]} fill={trazo ? 'none' : '#' + e.b} fillRule={conHuecos(e.simb) ? 'evenodd' : undefined} stroke={'#' + e.b}
          strokeWidth={trazo ? 6 : 2} strokeLinejoin="round" strokeLinecap="round" />
      )}
    </svg>
  );
}

/** El escudo de una crew: el armado si lo tiene, si no el de su nombre. `null` si su logo es una imagen. */
export function escudoDe(logo, nombre) {
  if (logo && !/^esc:/.test(logo)) return null;
  return leerEscudo(logo) || delNombre(nombre);
}

/** La sigla que sugiere un nombre: las iniciales si son varias palabras, si no las tres primeras letras. */
export function sugerirSigla(nombre) {
  const ps = String(nombre || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N} ]+/gu, ' ')
    .split(/\s+/).filter(Boolean);
  const s = ps.length > 1 ? ps.map((w) => w[0]).join('') : (ps[0] || '').slice(0, 3);
  return s.slice(0, 4).toUpperCase();
}

/** La tinta que se lee sobre un color: negra sobre los claros, blanca sobre los oscuros. */
export function tinta(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#F6F6F6';
  const n = parseInt(m[1], 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 150 ? '#030304' : '#F6F6F6';
}
