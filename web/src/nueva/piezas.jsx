// Las piezas comunes de la página nueva: la ventana, el botón, la cara, la foto, la tarjeta, el escudo, la bandera y la hora.
// Las usan la cáscara y todas las páginas de `nueva/paginas/`. Su CSS está en `base.css` (clases `nv-…`).
//
// ⚠️ La Liga no se pasa por propiedad: la pone la app en `LigaCtx` y cada pieza la lee de ahí. Una página la recibe además
// como `liga`, para sus propias cuentas.
// ⚠️ Sin dato no hay pieza: una cara sin foto es la silueta de la Liga; una tarjeta que no existe no se dibuja.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { limpio, siglaDe, utc } from '../liga.js';
import { siluetaDe } from '../sin_foto.js';
import { temaPuesto } from './extras.js';
import { fotoWeb } from '../cel.js';
import { TEMAS } from './temas.js';
import { despide } from './mueve.js';

/** La `Liga` de esta visita (`web/src/liga.js`). Dentro de una página nunca es `null` */
export const LigaCtx = createContext(null);
export const useLiga = () => useContext(LigaCtx);

/** Las imágenes de la maqueta que la página de hoy no tiene publicadas: su ruta dentro del R2 público (`liga.d.r2`).
 *  Mientras no estén subidas, cada fondo queda en su color plano: nada se rompe. Ver `escena()` */
export const ESCENAS = {
  papel: 'web/papel.webp',
  papel2: 'web/papel2.webp',
  rasgado: 'web/rasgado.webp',
  rasgado2: 'web/rasgado2.webp',
  'rasgado-am': 'web/rasgado-am.webp',
  'rasgado2-am': 'web/rasgado2-am.webp',
  muro: 'web/muro.webp',
  escena: 'web/escena.webp',
  'ia-callejon': 'web/ia-callejon.webp',
  premium: 'web/k-insignia-premium.webp',
  drop: 'web/k-drop.webp',
};
/** La dirección de una imagen de `ESCENAS`, o `''` sin Liga */
export function escena(liga, k) {
  const r2 = liga && liga.d && liga.d.r2;
  // 🎨 con un tema puesto, la escena de la página es la suya (temas.js)
  const te = k === 'escena' && r2 ? temaPuesto() : '';
  if (te) return r2 + '/web/' + TEMAS[te][2] + '.webp';
  if (r2 && (k === 'muro' || k === 'escena')) return fotoWeb(r2, k);
  return r2 && ESCENAS[k] ? r2 + '/' + ESCENAS[k] : '';
}
/** Las de `ESCENAS` como variables CSS (`--i-papel`…), para ponerlas en la raíz: el CSS las pide con `var()` */
export function escenasCss(liga) {
  const o = {};
  Object.keys(ESCENAS).forEach((k) => { const u = escena(liga, k); if (u) o['--i-' + k] = "url('" + u + "')"; });
  return o;
}

const cls = (...xs) => xs.filter(Boolean).join(' ');
/** Lo que tiene el foco, también dentro del shadow root de la página */
function conFoco() {
  let a = document.activeElement;
  while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement;
  return a;
}

const Equis = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg>
);

/**
 * La ventana. Se cierra tocando afuera, con Esc y con su ✕, y devuelve el foco a lo que la abrió.
 * `fondo`: `'negro'` (por defecto), `'papel'`, `'v'`, `'m'`, o la dirección de una imagen (va detrás, oscurecida).
 * `lado`: `'der'` la pega a la derecha, desde la cabecera hasta abajo (avisos, tu ventana); sin él va al centro.
 */
export function Hoja({ titulo, fondo = 'negro', abierta, alCerrar, lado = '', etiqueta, className, children }) {
  const ref = useRef(null);
  const antes = useRef(null);
  const cerrar = useRef(alCerrar);
  cerrar.current = alCerrar;
  useLayoutEffect(() => {
    const d = ref.current;
    if (!d) return undefined;
    if (abierta && !d.open) {
      antes.current = conFoco();
      // las de la derecha y las de arriba salen de debajo de la cabecera: hasta dónde llega ahora
      const cab = lado && lado !== 'abajo' && d.getRootNode().querySelector('.cab');
      if (lado && lado !== 'abajo') d.style.setProperty('--top', Math.max(0, cab ? cab.getBoundingClientRect().bottom : 0) + 'px');
      try { d.showModal(); } catch (e) { d.setAttribute('open', ''); }
    } else if (!abierta && d.open) {
      try { d.close(); } catch (e) { d.removeAttribute('open'); }
    }
    return undefined;
  }, [abierta]);
  // al cerrarse (Esc, afuera, la ✕ o el estado): el foco vuelve a donde estaba
  useEffect(() => {
    const d = ref.current;
    if (!d) return undefined;
    const alCierre = () => {
      const a = antes.current;
      antes.current = null;
      if (a && a.isConnected && a.focus) { try { a.focus({ preventScroll: true }); } catch (e) { /* sin foco */ } }
      if (cerrar.current) cerrar.current();
    };
    d.addEventListener('close', alCierre);
    return () => d.removeEventListener('close', alCierre);
  }, []);
  // si la página se desmonta con la ventana abierta, no queda nada trabado
  useEffect(() => () => { const d = ref.current; if (d && d.open) { try { d.close(); } catch (e) { /* ya cerrada */ } } }, []);
  const esImagen = /[/.]/.test(fondo || '');
  const pide = () => { const d = ref.current; if (d && d.open) despide(d, () => { try { d.close(); } catch (e) { if (cerrar.current) cerrar.current(); } }); };
  return (
    <dialog ref={ref} className={cls('nv-hoja', lado && 'nv-hoja-' + lado, !esImagen && 'nv-f-' + fondo, esImagen && 'nv-f-img', className)}
      aria-label={etiqueta || titulo || 'Ventana'}
      style={esImagen ? { '--nv-fondo': "url('" + fondo + "')" } : undefined}
      onClick={(e) => { if (e.target === ref.current) pide(); }}
      onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); pide(); } }}>
      {abierta ? (
        <>
          {lado === 'abajo' ? null : <button type="button" className="nv-cer" aria-label="Cerrar" onClick={pide}><Equis /></button>}
          <div className={lado === 'abajo' ? 'nv-hoja-c pf-zhc' : 'nv-hoja-c'}>
            {titulo ? <h2 className="gr nv-hoja-t">{titulo}</h2> : null}
            {children}
          </div>
          {lado === 'abajo' ? <button type="button" className="nv-zcl" onClick={pide}>Cerrar</button> : null}
        </>
      ) : null}
    </dialog>
  );
}

/**
 * El botón de afiche. `tono`: `'m'` magenta (por defecto), `'v'` verde, `'b'` blanco, `'n'` negro.
 * Con `href` es un enlace (`#/eventos` lo ataja la página; uno de afuera abre en otra pestaña).
 * `cargando`: no se puede tocar y lo dice. `chico`: la medida de dentro de una nota. `hecho`: el visto en vez de la flecha.
 */
export function Boton({ tono = 'm', onClick, href, cargando = false, chico = false, hecho = false, disabled = false, type = 'button', className, children, ...resto }) {
  const c = cls('bt', 'nv-bt', 'nv-t-' + tono, chico && 'nv-bt-ch', hecho && 'hecho', cargando && 'nv-carga', className);
  if (href && !disabled && !cargando) {
    const afuera = /^https?:\/\//i.test(href);
    return <a className={c} href={href} onClick={onClick} target={afuera ? '_blank' : undefined} rel={afuera ? 'noopener' : undefined} {...resto}>{children}</a>;
  }
  return (
    <button type={type} className={c} onClick={onClick} disabled={disabled || cargando} aria-busy={cargando || undefined} {...resto}>
      {children}
    </button>
  );
}

/**
 * La cara de alguien, redonda. `k`: su clave; `n`: su nombre (para quien no está en la tabla y para la silueta); `t`: el
 * lado en píxeles (`0`: la medida la pone el CSS de quien la usa). La foto sale de la Liga, que ya respeta «Ocultar mi foto»: sin foto, o si no carga, la silueta.
 */
// lo que ya se vio en esta visita está en la memoria: al volver a una página sale en el mismo cuadro, sin el hueco de «se está pidiendo»
const VISTAS = new Set();
export const trae = (src, lazy = true) => ({ loading: lazy && !VISTAS.has(src) ? 'lazy' : undefined, decoding: VISTAS.has(src) ? 'sync' : 'async', onLoad: () => { VISTAS.add(src); } });


/** La imagen que se dibuja cuando `src` cambia SÓLO de versión (`?v=`, `?r=`): la de antes se queda puesta hasta que la nueva termina de
 *  bajar. Otra persona u otra tarjeta entra de una vez */
const sinV = (u) => String(u || '').split('?')[0];
export function useSinHueco(src) {
  const [ve, setVe] = useState(src);
  const espera = !!(ve && src && ve !== src && sinV(ve) === sinV(src));
  useEffect(() => {
    if (ve === src) return undefined;
    if (!espera) { setVe(src); return undefined; }
    const i = new Image();
    i.onload = () => { VISTAS.add(src); setVe(src); };
    i.onerror = () => setVe(src);
    i.src = src;
    return () => { i.onload = null; i.onerror = null; };
  }, [src, ve, espera]);
  return espera ? ve : src;
}

export function Cara({ n, k, t = 48, className, lazy = true, grande = false }) {
  const liga = useLiga();
  const [mal, setMal] = useState('');
  const px = t > 130 || grande ? 1024 : 256;
  const src = liga ? ((k && liga.avUrl(k, px)) || (n && liga.avNombre ? liga.avNombre(n, px) : null)) : null;
  const nombre = n || (liga && k ? liga.nombreDe(k, '') : '');
  const usa = src && mal !== src ? src : siluetaDe(nombre);
  return (
    <img className={cls('nv-cara', usa !== src && 'nv-sil', className)} alt="" src={usa} width={t || undefined} height={t || undefined} style={!t ? undefined : /\bev-k\b/.test(className || '') ? { '--z': t + 'px' } : { width: t, height: t }}
      {...trae(usa, lazy)} data-fk={k || undefined}
      onError={() => { if (usa === src) setMal(src); }} />
  );
}

/** Una imagen que, si no carga, no deja el cuadrito roto: no se dibuja. `alt` vacío si sólo adorna */
export function Foto({ src: pide, alt = '', className, lazy = true, ...resto }) {
  const [mal, setMal] = useState(''), src = useSinHueco(pide);
  if (!src || mal === src) return null;
  return <img className={cls('nv-foto', className)} src={src} alt={alt} {...trae(src, lazy)} onError={() => setMal(src)} {...resto} />;
}

/**
 * Cuando no hay nada que mostrar: dice qué pasa y qué se puede hacer. `boton`: `{ texto, onClick, href, tono }`.
 * Nunca un hueco: quien la usa le da siempre un `titulo`.
 */
export function Vacio({ titulo, texto, boton, className }) {
  if (!titulo && !texto) return null;
  return (
    <div className={cls('nv-vacio', className)}>
      {titulo ? <p className="gr nv-vacio-t">{titulo}</p> : null}
      {texto ? <p className="nv-vacio-x">{texto}</p> : null}
      {boton && boton.texto ? <Boton tono={boton.tono || 'm'} chico onClick={boton.onClick} href={boton.href}>{boton.texto}</Boton> : null}
    </div>
  );
}

/** La bandera de un país (`cc`: dos letras). Sin país o sin archivo, nada */
export function Bandera({ cc, className }) {
  const [mal, setMal] = useState('');
  const c = String(cc || '').toLowerCase();
  if (!/^[a-z]{2}$/.test(c) || mal === c) return null;
  return <img className={cls('nv-bandera', className)} alt="" src={'/banderas/g/' + c + '.webp'} loading="lazy" decoding="async" onError={() => setMal(c)} />;
}

/** El logo de un servidor, en círculo y con el de hoy. `sv`: su código; `t`: el lado. Si no carga, su sigla */
export function Escudo({ sv, t = 44, className, alt }) {
  const liga = useLiga();
  const [mal, setMal] = useState('');
  if (!sv) return null;
  const src = liga ? liga.logo(sv, false, t) : '';
  const sigla = siglaDe(sv);
  if (!src || mal === src) {
    return <span className={cls('log', 'nv-escudo', 'nv-escudo-s', className)} style={{ width: t, height: t, fontSize: Math.max(11, Math.round(t * 0.3)) }} role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true}>{sigla}</span>;
  }
  return <img className={cls('log', 'nv-escudo', className)} alt={alt || ''} src={src} width={t} height={t} style={{ width: t, height: t }} loading="lazy" decoding="async" onError={() => setMal(src)} />;
}

const NOMBRE_CARTA = { temporada: 'Temporada', competitivo: 'Competitiva', servidor: 'Servidor', pais: 'País' };
/**
 * La tarjeta de alguien, de verdad. `k`: su clave; `carta`: `temporada` (por defecto), `competitivo`, `servidor` o `pais`;
 * `chica`: la de 300 px, para donde se dibuja en chico. La dirección sale de `liga.cartaUrl()`.
 * La caja deja 22 px libres a cada lado: ahí asoman los estilos de juego (`ancha.js` acomoda la imagen ancha).
 * Sin esa tarjeta, o si no carga, no se dibuja nada. Con `onClick` es un botón.
 */
export function Tarjeta({ k, carta = 'temporada', chica = false, onClick, className, lazy = true, etiqueta }) {
  const liga = useLiga();
  const [fallo, setFallo] = useState({ src: '', n: 0 });
  const va = useSinHueco(liga && k ? liga.cartaUrl(k, carta, chica) : null);
  if (!va) return null;
  const fallas = fallo.src === va ? fallo.n : 0;
  if (fallas > 1) return null;
  // si la chica no existe todavía, entra la grande
  const src = chica && fallas ? va.replace('.chica.webp', '.webp') : va;
  const nombre = liga.nombreDe(k, '');
  const texto = etiqueta || ('Tarjeta de ' + (NOMBRE_CARTA[carta] || carta) + (nombre ? ' de ' + nombre : ''));
  const img = (
    <img alt={onClick ? '' : texto} src={src} {...trae(src, lazy)}
      onError={() => setFallo((x) => ({ src: va, n: (x.src === va ? x.n : 0) + 1 }))} />
  );
  if (onClick) return <button type="button" className={cls('nv-tj', className)} onClick={onClick} aria-label={texto}>{img}</button>;
  return <span className={cls('nv-tj', className)}>{img}</span>;
}

/** Una hora o una fecha, como la dice la Liga («hoy 4:00 PM», «ayer», «el martes»), en la zona de quien mira */
export function Hora({ t, className }) {
  const liga = useLiga();
  if (!t || !liga) return null;
  const d = utc(t);
  if (isNaN(d)) return null;
  const texto = liga.cuando(t);
  if (!texto) return null;
  return <time className={className} dateTime={d.toISOString()}>{texto}</time>;
}

/** El nombre que se lee de alguien: el oficial si la Liga lo conoce; si no, el que vino, limpio */
export function nombreDe(liga, k, n) { return liga && k ? liga.nombreDe(k, n) : limpio(n || ''); }
