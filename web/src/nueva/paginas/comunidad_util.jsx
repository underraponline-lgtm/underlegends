// Lo que comparten las cuatro partes de Comunidad (Publicaciones, Buscar rival, Crews e Invita y gana): la fila de
// pestañas, las preguntas con su respuesta al lado, el escudo de una crew y cuatro ayudas chicas.
// ⚠️ Crews es otra página (`crews.jsx`) con la misma fila de pestañas: por eso vive aquí y no en `comunidad.jsx`.
import { useEffect, useRef, useState } from 'react';
import { achicar } from '../../imagen.js';
import { limpio } from '../../liga.js';
import { Escudo as EscudoDibujado, escudoDe } from '../../escudo.jsx';

export const W = typeof window !== 'undefined' ? window : {};
export const HUB = 'https://underlegends.pages.dev';
export const cls = (...xs) => xs.filter(Boolean).join(' ');
export const quieto = () => !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion:reduce)').matches);
/** Entrar con tu cuenta (`urlLogin` es de bot/paginas/cuenta.js: vuelve a esta misma dirección) */
export function entrar(modo) { if (W.urlLogin) location.href = W.urlLogin(modo); }
/** «carta» es la palabra de antes: en la página se dice «tarjeta» */
export const aTarjeta = (s) => String(s || '').replace(/\bCARTAS\b/g, 'TARJETAS').replace(/\bCARTA\b/g, 'TARJETA')
  .replace(/\bcartas\b/g, 'tarjetas').replace(/\bcarta\b/g, 'tarjeta').replace(/\bCartas\b/g, 'Tarjetas').replace(/\bCarta\b/g, 'Tarjeta');
export const mayus = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
export const llano = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Copia un texto. `true` si se pudo */
export async function copiar(t) {
  try { await navigator.clipboard.writeText(String(t)); return true; } catch (e) { return false; }
}
/** Un botón que copia y lo dice un momento en su mismo sitio (no mueve nada: cambia sólo la palabra) */
export function Copia({ texto, className = 'lk', children = 'Copiar', listo = 'Copiado', ...resto }) {
  const [e, setE] = useState('');
  useEffect(() => { if (!e) return undefined; const t = setTimeout(() => setE(''), 2200); return () => clearTimeout(t); }, [e]);
  return (
    <button type="button" className={className} onClick={async () => setE((await copiar(texto)) ? 'si' : 'no')} {...resto}>
      <span role="status">{e === 'si' ? listo : e === 'no' ? 'No se pudo copiar' : children}</span>
    </button>
  );
}

export const Flecha = ({ izq }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d={izq ? 'M15 4l-8 8 8 8' : 'M9 4l8 8-8 8'} /></svg>
);

const PARTES = [['publicaciones', 'Publicaciones'], ['rival', 'Buscar rival'], ['crews', 'Crews'], ['invitar', 'Invita y gana']];
/** La fila de pestañas de Comunidad. `en`: cuál está abierta */
export function PartesComunidad({ en, ir }) {
  const fila = useRef(null);
  // en el celular la fila no cabe entera: la abierta se corre hasta que se lee completa
  useEffect(() => {
    const n = fila.current, a = n && n.querySelector('[aria-current=page]');
    if (!a) return;
    [n, n.firstElementChild].forEach((c) => { if (c.scrollWidth > c.clientWidth) c.scrollLeft += a.getBoundingClientRect().left - c.getBoundingClientRect().left - 20; });
  }, [en]);
  return (
    <nav className="cm-nav" ref={fila} aria-label="Partes de Comunidad"><div className="an">
      {PARTES.map(([r, t]) => (
        <a key={r} className="gr" href={'#/' + r} aria-current={en === r ? 'page' : undefined}
          onClick={(e) => { if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); ir(r); }}>{t}</a>
      ))}
    </div></nav>
  );
}

/** Si la pantalla es ancha (la respuesta va al lado) o angosta (se abre debajo de su pregunta) */
export function useAncha(px = 741) {
  const q = '(min-width:' + px + 'px)';
  const [a, setA] = useState(() => !W.matchMedia || W.matchMedia(q).matches);
  useEffect(() => {
    if (!W.matchMedia) return undefined;
    const m = W.matchMedia(q), f = () => setA(m.matches);
    f();
    if (m.addEventListener) m.addEventListener('change', f); else m.addListener(f);
    return () => { if (m.removeEventListener) m.removeEventListener('change', f); else m.removeListener(f); };
  }, [q]);
  return a;
}

/** Las preguntas de una parte: `lista` es `[[pregunta, respuesta]]`. En pantalla ancha la respuesta va al lado; en el
 *  celular se abre debajo de la pregunta que tocaste */
export function Preguntas({ lista }) {
  const ancha = useAncha();
  const [n, setN] = useState(0);
  const L = lista.filter((x) => x && x[0] && x[1]);
  if (!L.length) return null;
  const sel = Math.min(n, L.length - 1);
  return (
    <div className="cm-fq">
      <div className="li" role="group">
        {L.map((q, i) => {
          const on = i === sel;
          return [
            <button key={'b' + i} type="button" onClick={() => setN(ancha ? i : (on ? -1 : i))}
              {...(ancha ? { 'aria-pressed': on } : { 'aria-expanded': on })}>{q[0]}</button>,
            <div key={'r' + i} className="rs" hidden={!on}><p>{q[1]}</p></div>,
          ];
        })}
      </div>
      <div className="re" aria-live="polite">
        {L.map((q, i) => <div key={i} className={i === (sel < 0 ? 0 : sel) ? 's' : undefined}><h3 className="gr">{q[0]}</h3><p>{q[1]}</p></div>)}
      </div>
    </div>
  );
}

/** El escudo de una crew: su imagen si subió una; si no, el armado (o el que sale de su nombre). Clase `cm-e`, como en la
 *  lista, la ficha y la tabla */
export function EscudoCrew({ logo, nombre, sigla, className = 'cm-e' }) {
  const [mal, setMal] = useState('');
  const e = escudoDe(logo, nombre);
  if (!e && logo && mal !== logo) return <img className={className} src={logo} alt="" loading="lazy" decoding="async" onError={() => setMal(logo)} />;
  return <span className={cls(className, 'cm-ed0')} aria-hidden="true"><EscudoDibujado e={e || escudoDe('', nombre)} sigla={sigla} /></span>;
}
// 🎨 Lo que va detrás de cada escudo, como en la maqueta. `f`: el fondo del círculo; `ficha`: el de su escena, cuando la
// imagen trae su propio cuadro; `clara`: el fondo es claro y el texto va oscuro; `llena`: la imagen ocupa todo el círculo.
// ⚠️ Sólo valen para la imagen que cada una tiene hoy. Una crew que no está aquí sale con lo de abajo: su escudo armado
// sobre carbón, o su imagen llenando el círculo sobre negro.
const ASPECTO = {
  follombia: { f: '#e9e6dc', clara: true }, ks: { f: '#2b3340' }, desiertodeatacama: { f: '#f1eee5', clara: true }, metricos: { f: '#17171c' },
  venecomafia: { f: '#000', ficha: '#7c2230', llena: true }, youngprospects: { f: '#000', ficha: '#0f4a86', llena: true }, raptico: { f: '#ffd84d', clara: true },
  losnortenos: { f: '#2a2723', ficha: '#4a5f80', llena: true }, ffacrew: { f: '#1c0f2b' }, zeta: { f: '#0a0613', ficha: '#47279a', llena: true },
  cfm: { f: '#17171c' }, losmentalistas: { f: '#000', ficha: '#6b1014', llena: true }, fullraper: { f: '#fff', clara: true },
};
export function aspectoCrew(c, logo) {
  const k = llano(c && c.id).replace(/[^a-z0-9]/g, '');
  return ASPECTO[k] || (escudoDe(logo || (c && c.logo), c && c.nombre) ? { f: '#17171c' } : logo || (c && c.logo) ? { f: '#0b0b0d', llena: true } : { f: '#17171c' });
}
/** La portada de la crew (una escena nuestra, ya en el R2) con su velo, como `style`. Sin portada, nada */
export const PORTADAS = [['', 'Sin portada'], ['ia-mercado', 'Mercado'], ['ia-plaza', 'Plaza'], ['ia-lluvia', 'Lluvia'], ['ia-estudio', 'Estudio'], ['ia-libreta', 'Libreta'], ['ia-luna', 'Luna']];
export const portadaCrew = (liga, c) => { const e = c && c.pt; return e && liga && liga.d && liga.d.r2
  ? { backgroundImage: 'linear-gradient(90deg,rgba(3,3,4,.5),rgba(3,3,4,.72)),url("' + liga.d.r2 + '/web/' + e + '.webp")' } : null; };
/** Elegir la portada: las seis escenas y «Sin portada» */
export function EligePortada({ liga, v, pon }) {
  return <div className="cm-fo2 po" role="group" aria-label="Portada">{PORTADAS.map(([k, n]) => <button key={k || 'no'} type="button" aria-pressed={v === k} aria-label={n} onClick={() => pon(k)}>{k ? <img src={liga.d.r2 + '/web/' + k + '.webp'} alt="" loading="lazy" /> : <span>Sin portada</span>}</button>)}</div>;
}
/** «Usar una imagen de escudo»: se achica aquí a 512 y pasa por el filtro del servidor. `pon([blob, url])` */
export function ImagenEscudo({ hay, pon, mal }) {
  const elegir = async (e) => {
    const a = e.target.files && e.target.files[0]; e.target.value = '';
    if (!a) return;
    if (!/^image\//.test(a.type)) { mal('Eso no es una imagen.'); return; }
    try { const b = await achicar(a, 512, 512, 300 * 1024); pon([b, URL.createObjectURL(b)]); } catch (x) { mal('No pude usar esa imagen: ' + x.message); }
  };
  return hay ? <button type="button" className="lk" onClick={() => pon(null)}>Volver al escudo armado</button>
    : <label className="lk cm-img">Usar una imagen de escudo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={elegir} /></label>;
}
/** El escudo en su baldosa (`cm-ti`): un círculo con el fondo de esa crew */
export function Baldosa({ c, logo, k = '' }) {
  const a = aspectoCrew(c, logo);
  return <span className={cls('cm-ti', a.clara && 'cl', k)} style={a.llena ? { '--f': a.f, padding: 0 } : { '--f': a.f }}><EscudoCrew logo={logo || c.logo} nombre={c.nombre} sigla={c.sigla} /></span>;
}

/** Una imagen que, si no carga, no deja el cuadrito roto */
export function Img({ src, className, alt = '', ...resto }) {
  const [mal, setMal] = useState('');
  if (!src || mal === src) return null;
  return <img className={className} src={src} alt={alt} loading="lazy" decoding="async" onError={() => setMal(src)} {...resto} />;
}

/** La tarjeta de alguien como imagen suelta (dentro de una publicación va recortada por su caja). Pasa por
 *  `liga.cartaUrl`, así que es la de su crew si la eligió. Sin tarjeta, o si no carga, nada */
export function ImgTarjeta({ liga, k, carta = 'temporada', className, alt }) {
  const u = k ? liga.cartaUrl(k, carta, true) : null;
  return <Img className={className} src={u || ''} alt={alt === undefined ? 'La tarjeta de ' + liga.nombreDe(k, '') : alt} />;
}
/** Si esa persona tiene esa tarjeta (lo dice su fila: `c`) */
export const tieneTarjeta = (liga, k, carta = 'temporada') => { const f = k ? liga.quienK(k) : null; return !!(f && (f.c || []).includes(carta)); };

const PALABRA = ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince',
  'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte'];
/** Un número chico, en letras: «trece». Desde el 21, en cifras */
export const enLetras = (n) => PALABRA[n] || String(n);

/** El nombre de una crew. Lo que viene TODO en mayúsculas se baja a la inicial («VENECOMAFIA» → «Venecomafia»), menos las
 *  palabras de tres letras o menos, que suelen ser siglas («FFA Crew», «CFM») */
export function nombreCrew(c) {
  const n = limpio((c && c.nombre) || '');
  return n && n === n.toUpperCase() ? n.split(' ').map((p) => (p.length > 3 ? p.charAt(0) + p.slice(1).toLowerCase() : p)).join(' ') : n;
}
