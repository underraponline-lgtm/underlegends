// Lo que comparten las partes del perfil de un rapero (`perfiles_rapero.jsx` y `perfiles_abajo.jsx`): textos, fechas,
// la cara por nombre, la tarjeta en su caja y la copa de la vitrina. Las clases son las de la maqueta con `pf-` delante.
import { useEffect, useRef } from 'react';
import { MESES, capital, diaISO, limpio } from '../../liga.js';
import { sinB } from '../../perfil_datos.js';
import { Cara, Tarjeta } from '../piezas.jsx';
import { alMedir } from '../medida.js';

export const cl = (...xs) => xs.filter(Boolean).join(' ');
/** «tu» o «su», según de quién sea el perfil */
export const tuSu = (esYo, tu, su) => (esYo ? tu : su);
/** 59.8 → «59,8» */
export const coma = (v) => String(Math.round((Number(v) || 0) * 10) / 10).replace('.', ',');
/** «6 de diciembre» */
export const fechaL = (t) => {
  if (!t) return '';
  const [, m, d] = diaISO(new Date(t)).split('-');
  return Number(d) + ' de ' + MESES[Number(m) - 1];
};
export const plural = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);
/** «carta» es de la página de hoy: aquí se dice «tarjeta» */
export const aTarjeta = (s) => String(s || '').replace(/\bCARTAS\b/g, 'TARJETAS').replace(/\bCARTA\b/g, 'TARJETA')
  .replace(/\bCartas\b/g, 'Tarjetas').replace(/\bCarta\b/g, 'Tarjeta').replace(/\bcartas\b/g, 'tarjetas').replace(/\bcarta\b/g, 'tarjeta');

export const ORDEN = ['temporada', 'competitivo', 'servidor', 'pais'];
export const NOMBRE = { temporada: 'Temporada', competitivo: 'Competitivo', servidor: 'Servidor', pais: 'País' };
const LETRA = { temporada: 't', competitivo: 'c', servidor: 's', pais: 'p' };

/** Los eventos que pide una tarjeta (`liga.d.requisitos`), o 0 */
export function pide(liga, id) {
  const q = ((liga.d && liga.d.requisitos) || []).find((x) => x.id === id);
  const m = q && /(\d+)/.exec((q.pide || [])[0] || '');
  return m ? Number(m[1]) : 0;
}
/** Su rango, sólo si llegó a los eventos que pide el Competitivo: antes no hay letra */
export function rangoDe(liga, f) {
  if (!f || !f.rg) return '';
  const ev = typeof f.evc === 'number' ? f.evc : Number(f.ev) || 0;
  return ev >= pide(liga, 'competitivo') ? f.rg : '';
}

/** La cara de alguien por su nombre (un rival puede no estar en la tabla). El tamaño lo pone el CSS de la maqueta */
export function CaraN({ liga, n, k, className }) {
  const q = k ? null : n ? liga.quien(n) : null;
  return <Cara k={k || (q ? q.k : '')} n={sinB(n)} t={null} className={className} />;
}

/** El nombre grande en su renglón: con letras anchas (M, C) o muchas, se achica hasta que entra; también al girar el celular */
export function useCabe(n) {
  const h = useRef(null);
  useEffect(() => {
    const medir = () => {
      const e = h.current;
      if (!e) return;
      e.style.fontSize = '';
      // ⚠️ la cuenta es la del artifact, tal cual: el ancho del nombre va con el zoom de las pantallas anchas y el de su casilla no,
      // así que ahí el nombre deja un poco más de aire a la derecha. Es lo aprobado
      if (!e.classList.contains('px-no')) {
        const f = e.clientWidth / Math.max(1, e.scrollWidth);
        if (f < 1) e.style.fontSize = Math.floor(parseFloat(getComputedStyle(e).fontSize) * f * 0.995) + 'px';
        return;
      }
      const w = e.clientWidth, H = Array.from(e.children);
      H.forEach((s) => { s.style.width = 'max-content'; });
      const m = Math.max(1, ...H.map((s) => s.getBoundingClientRect().width / (s.currentCSSZoom || 1)));
      H.forEach((s) => { s.style.width = ''; });
      if (m > w) e.style.fontSize = Math.floor(((parseFloat(getComputedStyle(e).fontSize) * w) / m) * 0.99) + 'px';
    };
    return alMedir(h.current, medir);
  }, [n]);
  return h;
}

// 🏁 LAS QUE GANÓ EN EL CIERRE DE UNA TEMPORADA (31/12/2026, bot/cierre.js): llegan con lo público del perfil (`ex.ci`), sólo si están prendidas.
// Van al lado de las de siempre con `ci:<id>` como nombre
const NOMBRE_CI = { campeon: 'Campeón', cinturon: 'Cinturón', temporada: 'Top 5', competitivo: 'Top 5 Competitivo', ganador: 'Premio', staff: 'Equipo', nominado: 'Nominación' };
/** `{ 'ci:campeon': { src, chica, t, n } }`, en el orden en que salen */
export function delCierre(liga, ex) {
  const out = {};
  (((ex && ex.ci) || {}).c || []).forEach(([id, a, t]) => { out['ci:' + id] = { src: liga.d.r2 + '/' + a, chica: liga.d.r2 + '/' + a.replace('.webp', '.chica.webp'), t: aTarjeta(t), n: NOMBRE_CI[id.split('-')[0]] || 'Cierre' }; });
  return out;
}
/** Una tarjeta en la caja de la maqueta (`.zt`). Sin esa tarjeta, nada. `ci`: una del cierre (`delCierre()`), con su propia forma */
export function Tj({ liga, k, carta = 'temporada', chica = true, lazy = true, ci }) {
  if (ci) return <span className="pf-zt pf-ci"><span className="nv-tj"><img src={chica ? ci.chica : ci.src} alt={ci.t} loading={lazy ? 'lazy' : undefined} onError={(e) => { if (e.target.src !== ci.src) e.target.src = ci.src; }} /></span></span>;
  if (!liga.cartaUrl(k, carta)) return null;
  return <span className={cl('pf-zt', 'pf-' + LETRA[carta])}><Tarjeta k={k} carta={carta} chica={chica} lazy={lazy} /></span>;
}

/** Los degradados de las copas: una vez, en la raíz del perfil */
export function CopasDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <linearGradient id="pfco"><stop offset="0" stopColor="#8a5c00" /><stop offset=".38" stopColor="#ffe794" /><stop offset=".62" stopColor="#f0b92c" /><stop offset="1" stopColor="#8f6100" /></linearGradient>
        <linearGradient id="pfcp"><stop offset="0" stopColor="#6a7079" /><stop offset=".4" stopColor="#fafcff" /><stop offset=".65" stopColor="#bcc3cb" /><stop offset="1" stopColor="#747a83" /></linearGradient>
        <linearGradient id="pfcb"><stop offset="0" stopColor="#6d330d" /><stop offset=".4" stopColor="#f6bd8a" /><stop offset="1" stopColor="#93481a" /></linearGradient>
      </defs>
    </svg>
  );
}
/** La copa. `m`: `o` oro, `p` plata, `b` bronce; `t`: 1 a 3, más grande cuanta más gente había */
export function Copa({ m = 'o', t = 1 }) {
  const u = 'url(#pfc' + m + ')';
  return (
    <svg className={'pf-cp' + t} viewBox="0 0 100 130" aria-hidden="true">
      <path d="M23 22C2 20 4 58 34 60M77 22c21-2 19 36-11 38" fill="none" stroke={u} strokeWidth="7" />
      <path d="M20 10h60c0 40-8 62-30 66C28 72 20 50 20 10z" fill={u} />
      <path d="M30 16c0 28 4 42 12 51" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="4" strokeLinecap="round" />
      <path d="M45 74h10l3 24H42z" fill={u} />
      <path d="M50 26l4.7 9.6 10.6 1.5-7.7 7.5 1.8 10.5L50 50.1l-9.4 5 1.8-10.5-7.7-7.5 10.6-1.5z" fill="#1a1204" fillOpacity=".55" />
      <path d="M30 98h40v9H30z" fill={u} />
      <path d="M20 107h60v20H20z" fill="#141418" />
      <path d="M20 107h60v3H20z" fill={u} />
    </svg>
  );
}
export const grande = (gente) => (gente >= 50 ? 3 : gente >= 25 ? 2 : 1);

/** El nombre de un evento para leer: sin título, «Evento de <su servidor>», y nunca todo en mayúsculas */
/** El nombre de un evento como se lee, sin el «VOL», el formato pegado al final ni los gritos: «DESGRACIAS EN TOKYO VOL 32 1v1» es «Desgracias en Tokyo 32» */
export function corto(n) {
  // «dragon fire SHONEN VERSE BATTLES fire dragon»: los nombres de los emojis de las puntas, no van
  let t = String(n || '').replace(/\p{Script=Egyptian_Hieroglyphs}/gu, ' ').replace(/\s+/g, ' ').trim().replace(/^(?:[a-z_]+ )+(\p{Lu}[\p{Lu}\d\s.:'-]{4,}?)(?: [a-z_]+)+$/u, '$1');
  const s = t.replace(/\s*[-|·:]?\s*\(?\b(1\s*v(s)?\.?\s*1|2\s*v(s)?\.?\s*2|pandillas?|duplas?|cypher)\b\)?\s*$/i, '').trim();
  if (s.length >= 4) t = s;
  t = t.replace(/\s*\bvol(?:umen)?\.?\s*(\d+)\b/i, (_, x) => (Number(x) === 1 ? '' : ' ' + Number(x))).trim() || t;
  const L = t.replace(/[^\p{L}]/gu, ''), M = L.replace(/[^\p{Lu}]/gu, '');
  if (L.length > 5 && M.length > L.length * 0.6) t = t.toLowerCase().replace(/(^|[\s(¿¡«"'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\b(I{1,3}|Iv|Vi{0,3}|Ix|Xi{0,3})$/i, (x) => x.toUpperCase());
  return capital(t.replace(/ (En|De|Del|La|El|Los|Las|Y|A|EN|DE|DEL|LA|EL|Con|Un|Una) (?=\S)/g, (x) => x.toLowerCase()));
}
export function nomEvento(liga, e) {
  const n = String(e.nom || '').trim();
  if (n && !/^\(?\s*sin\s+t[ií]tulo\s*\)?/i.test(n)) return corto(n);
  const sv = limpio((liga.svs[e.sv] || {}).nombre || '');
  return sv ? 'Evento de ' + sv : 'Evento sin nombre';
}
