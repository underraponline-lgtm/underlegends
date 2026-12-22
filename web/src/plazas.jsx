// 🗺️ «PLAZAS CERCA DE TI» (Dlx, 04/12/2026: «agreguemos esta página a la website»). Las plazas, ligas y colectivos de
// freestyle presencial de cada país, sobre UN MAPA, con sus próximas fechas. `#/plazas`: en el menú desde el 05/12/2026
// (dentro de Eventos y como sección propia, arriba.jsx); antes, sólo con la vista previa `?prev=plazas`.
//
// 🎟️ EL DISEÑO ES LA «B · EL CARTEL» DE LA MAQUETA, con las ENTRADAS de la A (Dlx, 05/12/2026: «me gusta más la B pero
// más originalidad pongámosle, y quizás que nos llevemos los tickets de eventos para la B, y ahí tú ve»). La página es
// el mundo impreso de la plaza: lo que viene son ENTRADAS (la próxima grande, con su sello de HOY, su afiche y el código
// de la plaza; las demás en una tira que se desliza en el celular), el país se elige en barras al lado de un mapa de
// papel, y las plazas son el LINE-UP de un festival (el nombre más grande cuantos más seguidores). Las que el Pase destapa
// están TAPADAS con cinta en el mismo cartel, donde se extrañan, y no en una lista aparte.
//
// 📍 CERCA DE TI DE VERDAD (Dlx, 05/12/2026: «que sepa tu ubicación aproximada… un cierto límite de kilómetros, y entre
// más lejos, más premio, o sea, desbloqueado… cada uno va a estar por su país, pero también puede ver los eventos de otros
// países»; a las opciones, «150 km», «todo el mapa», «aproximada sola + botón»). La vista de entrada es «Cerca de ti»: lo
// abierto a menos de 150 km, de cualquier país, con a cuántos km está cada cosa. Dónde estás lo pone el proxy de la
// página (la ciudad aproximada de tu conexión) y el botón «Usar mi ubicación» la afina (se redondea a ~1 km acá y a ~11
// km antes de salir de la página; la de este aparato queda en `lg:plazas-gps`, en ningún otro lado).
// 🖼️ Y CON IMÁGENES (Dlx: «al costado de los títulos está como vacío… poner imágenes de los freestylers o algo así más
// intuitivo»; a qué imágenes, el logo y el afiche de la plaza Y la gente de la Liga): el logo de cada plaza (su foto de
// Instagram, copiada a R2 por el motor) en las entradas, el cartel y la credencial; el afiche real en la entrada grande; y
// al lado de los títulos, caras de quienes compiten en la Liga desde ese país (dice «en la Liga», no que vayan a la
// plaza). Sin logo, un monograma de color.
//
// Los datos: `/api/plazas` (bot/plazas.js). El RECORTE DEL PREMIUM VIENE HECHO del Worker: sin el Pase Premium llegan
// abiertas las plazas a menos de 150 km (o las 3 más cercanas) y las demás como pin tapado (país, ciudad, el punto y la
// distancia). Acá no se esconde nada: lo que no te toca no está en la respuesta.
// El mapa: las formas de los países ya proyectadas (`plazas_mapa.json`, de herramientas/plazas_mapa.py, sin teselas de
// nadie); cada punto se proyecta con la MISMA cuenta (`proy` de cada cuadro). España va en un recuadro sobre el Atlántico.
// Sin dato no hay pieza: sin fechas que vienen, las entradas no se dibujan; sin plazas tapadas, tampoco la llamada.
// ⏳ El sello «Socia» (`p.socia`) tiene su lugar y hoy no lo tiene nadie: no hay plazas socias todavía.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DIAS, MESES, PAIS, limpio, num } from './liga.js';
import { Bandera, Cara, Ico } from './piezas.jsx';
import COL_PAIS from './colores_pais.json';
import MAPA from './plazas_mapa.json';
import CSS_PAGINA from './css/plazas.css?inline';
import { usarCss } from './css.js';

usarCss('plazas', CSS_PAGINA);

const AM = MAPA.cuadros.am, ES = MAPA.cuadros.es;
const W = AM.proy.w, H = AM.proy.h;
// el recuadro de España, sobre el Atlántico (al este de Nueva Escocia): dónde y a qué escala va dentro del de América
const ES_X = 712, ES_Y = 16, ES_S = 0.9;
/** 🏳️ el punto central de cada país (su polo, `l` de herramientas/plazas_mapa_extra.py), en el cuadro de América: ahí va
 * su burbuja con el mapa lejos. En la mediana de sus plazas, Argentina y Uruguay (Buenos Aires y Montevideo) se pisaban */
const POLO = {};
const CENTROAMERICA = new Set(['gt', 'sv', 'hn', 'ni', 'cr', 'pa', 'bz']);
for (const p of AM.paises) if (p.cc && p.l) POLO[p.cc] = [p.l[0], p.l[1]];
for (const p of ES.paises) if (p.cc && p.l) POLO[p.cc] = [ES_X + p.l[0] * ES_S, ES_Y + p.l[1] * ES_S];
const TIPO = { plaza: 'Plaza', liga: 'Liga', colectivo: 'Colectivo', torneo: 'Torneo', productora: 'Productora', pro: 'Pro' };
const PREMIUM = '#/pase/premium';
const R2 = 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/';
const CERCA = '@';                                   // la «selección» de la vista «Cerca de ti» (los países son dos letras)
const GPS_KEY = 'lg:plazas-gps';

/** lat/lng → el punto del cuadro de América (España, a su recuadro) */
function punto(lat, lng) {
  const enEs = lng > -20;
  const P = (enEs ? ES : AM).proy;
  const x = (lng - P.lng0) * Math.PI / 180 * P.k;
  const y = (P.ytop - Math.log(Math.tan(Math.PI / 4 + (Math.max(-85, Math.min(85, lat)) * Math.PI) / 360))) * P.k;
  return enEs ? [ES_X + x * ES_S, ES_Y + y * ES_S] : [x, y];
}
/** La caja de un país en el cuadro de América */
function cajaPais(cc) {
  const a = AM.paises.find((p) => p.cc === cc && p.b);
  if (a && cc !== 'es') return a.b;
  const e = ES.paises.find((p) => p.cc === cc && p.b);
  return e ? [ES_X + e.b[0] * ES_S, ES_Y + e.b[1] * ES_S, ES_X + e.b[2] * ES_S, ES_Y + e.b[3] * ES_S] : null;
}
/** Los km de `radio` a la redonda de un punto, en el cuadro (para el círculo y para acercar el mapa) */
function radioEnCuadro(g, radio) {
  const [x] = punto(g.lat, g.lng);
  const [x2] = punto(g.lat, g.lng + radio / (111.32 * Math.cos((g.lat * Math.PI) / 180)));
  return Math.abs(x2 - x);
}
/** 🔍 el mapa se puede acercar hasta ×60: a esa escala las ciudades de una misma región (Santiago, Valparaíso, Viña) ya
 * quedan separadas; más no sirve, porque el mapa es de países y no de calles (las calles las da «Cómo llegar») */
const ZOOM_MAX = 60;
/** que el mapa no se salga del marco al moverlo */
function encuadrar(v) {
  const s = Math.min(ZOOM_MAX, Math.max(1, v.s));
  return { s, tx: Math.min(0, Math.max(W - W * s, v.tx)), ty: Math.min(0, Math.max(H - H * s, v.ty)) };
}
/** acercar o alejar ×k alrededor de un punto del cuadro (el del dedo, el del mouse o el centro) */
function zoomEn(v, k, cx, cy) {
  const s = Math.min(ZOOM_MAX, Math.max(1, v.s * k)), f = s / v.s;
  return encuadrar({ s, tx: cx - (cx - v.tx) * f, ty: cy - (cy - v.ty) * f });
}
/** 🧭 «CÓMO LLEGAR», CON TU APP DE MAPAS (Dlx, 06/12/2026: «agrega una opción de Google Maps para ver cómo llegar hasta
 * allá, o que abra Apple Maps dependiendo del predeterminado del usuario»). Una página no puede leer qué app de mapas
 * eligió cada uno, así que: en iPhone, iPad y Mac, Apple Maps; en Android, un link `geo:` (el sistema lo abre con la app
 * de mapas que la persona tenga por defecto); en el resto, Google Maps. Al lado, «▾» para elegir otra, y se recuerda.
 * Siempre con la plaza de DESTINO y SIN tu origen: lo pone tu teléfono, tu ubicación nunca va en una URL. Con el lugar
 * del afiche si lo hay; si no, el punto de su ciudad. */
const MAPAS_KEY = 'lg:mapas';
const APPS_MAPA = [['auto', 'Tu app de mapas'], ['google', 'Google Maps'], ['apple', 'Apple Maps'], ['waze', 'Waze']];
const esApple = () => typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent)));
const esAndroid = () => typeof navigator !== 'undefined' && /Android/.test(navigator.userAgent);
function destino(p, lugar) {
  const conPunto = typeof p.lat === 'number' && typeof p.lng === 'number';
  const txt = lugar ? [lugar, p.ciudad, nomPais(p.cc)].filter(Boolean).join(', ') : '';
  return { txt, punto: conPunto ? p.lat + ',' + p.lng : '', ciudad: [p.ciudad, nomPais(p.cc)].filter(Boolean).join(', ') };
}
function urlMapa(app, p, lugar) {
  const d = destino(p, lugar), q = d.txt || d.punto || d.ciudad;
  const a = app === 'auto' ? (esApple() ? 'apple' : esAndroid() ? 'geo' : 'google') : app;
  if (a === 'apple') return 'https://maps.apple.com/?daddr=' + encodeURIComponent(q);
  if (a === 'waze') return d.txt || !d.punto ? 'https://waze.com/ul?q=' + encodeURIComponent(q) + '&navigate=yes' : 'https://waze.com/ul?ll=' + encodeURIComponent(d.punto) + '&navigate=yes';
  if (a === 'geo') return 'geo:' + (d.punto || '0,0') + '?q=' + encodeURIComponent(d.txt || d.punto || d.ciudad);
  return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(q);
}
const appGuardada = () => { try { const v = localStorage.getItem(MAPAS_KEY); return APPS_MAPA.some((x) => x[0] === v) ? v : 'auto'; } catch { return 'auto'; } };
/** el botón (o link) «Cómo llegar» con su «▾» para elegir la app */
function Llegar({ p, lugar, boton }) {
  const [app, setApp] = useState(appGuardada);
  const [abierto, setAbierto] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => { if (ref.current && !e.composedPath().includes(ref.current)) setAbierto(false); };
    const esc = (e) => { if (e.key === 'Escape') setAbierto(false); };
    document.addEventListener('pointerdown', fuera); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', esc); };
  }, [abierto]);
  const elegir = (a) => { setApp(a); setAbierto(false); try { localStorage.setItem(MAPAS_KEY, a); } catch { /* sin guardar */ } };
  const nom = APPS_MAPA.find((x) => x[0] === app)[1];
  return (
    <span className={'plc-llegar' + (boton ? ' boton' : '')} ref={ref}>
      <a className={boton ? 'btn borde chico' : 'plc-en-a'} href={urlMapa(app, p, lugar)} target="_blank" rel="noopener noreferrer"
        aria-label={'Cómo llegar a ' + (p.nombre || '@' + p.ig) + (app === 'auto' ? '' : ', con ' + nom)}>{boton ? <Ico n="mira" t={14} /> : null}{boton ? ' ' : ''}Cómo llegar</a>
      <button type="button" className="plc-llegar-b" aria-haspopup="menu" aria-expanded={abierto} aria-label={'Elegir la app de mapas (ahora: ' + nom + ')'}
        onClick={() => setAbierto((v) => !v)}>▾</button>
      {abierto ? (
        <span className="plc-llegar-m" role="menu">
          {APPS_MAPA.map(([k, t]) => (
            <a key={k} role="menuitemradio" aria-checked={k === app} href={urlMapa(k, p, lugar)} target="_blank" rel="noopener noreferrer" onClick={() => elegir(k)}>
              {k === app ? '✓ ' : ''}{t}</a>
          ))}
        </span>
      ) : null}
    </span>
  );
}

/** La transformación que acerca el mapa a una caja (con aire), sin pasar de ×7 */
function acercar(b) {
  if (!b) return { s: 1, tx: 0, ty: 0 };
  const bw = Math.max(70, b[2] - b[0]) * 1.3, bh = Math.max(70, b[3] - b[1]) * 1.3;
  const s = Math.min(7, Math.max(1, Math.min(W / bw, H / bh)));
  const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
  const tx = Math.min(0, Math.max(W - W * s, W / 2 - cx * s)), ty = Math.min(0, Math.max(H - H * s, H / 2 - cy * s));
  return { s, tx, ty };
}

/** Hoy en hora del este, `YYYY-MM-DD` (las fechas de los afiches son días, sin hora) */
function hoyET() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
const fechaDe = (s) => { const [a, m, d] = String(s).split('-').map(Number); return new Date(Date.UTC(a, m - 1, d)); };
const masDias = (s, n) => { const t = fechaDe(s); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const DIA_N = { domingo: 0, lunes: 1, martes: 2, 'miércoles': 3, jueves: 4, viernes: 5, 'sábado': 6 };
function proximoDia(dia, hoy) {
  const w = DIA_N[dia];
  if (w === undefined) return '';
  return masDias(hoy, (w - fechaDe(hoy).getUTCDay() + 7) % 7);
}
const plural = (n, uno, varios) => num(n) + ' ' + (n === 1 ? uno : varios);
const seguidores = (n) => (n >= 10000 ? Math.round(n / 1000) + ' mil' : num(n));
const OTROS_PAISES = { br: 'Brasil', ca: 'Canadá', fr: 'Francia', pt: 'Portugal', ma: 'Marruecos', dz: 'Argelia', gy: 'Guyana',
  sr: 'Surinam', bz: 'Belice', jm: 'Jamaica', ht: 'Haití', tt: 'Trinidad y Tobago', bs: 'Bahamas', ad: 'Andorra', cu: 'Cuba', ni: 'Nicaragua' };
const nomPais = (cc) => PAIS[cc] || OTROS_PAISES[cc] || String(cc || '').toUpperCase();
const fijaTx = (f) => ['Todos los ' + (/[ao]$/.test(f.dia) ? f.dia + 's' : f.dia), f.hora].filter(Boolean).join(' · ');
const corto = (s) => s.slice(0, 3);
/** «vie 18 dic», y con el año cuando falta más de dos meses (un «dom 4 abr» sin año confunde) */
const fechaCorta = (s, hoy) => {
  const f = fechaDe(s);
  return corto(DIAS[f.getUTCDay()]) + ' ' + f.getUTCDate() + ' ' + corto(MESES[f.getUTCMonth()]) + (s > masDias(hoy, 60) ? ' ' + f.getUTCFullYear() : '');
};
const haceTx = (s, hoy) => {
  if (!s) return '';
  const d = Math.round((fechaDe(hoy) - fechaDe(s)) / 864e5);
  return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : d < 30 ? 'hace ' + d + ' días' : 'hace ' + Math.round(d / 30) + (Math.round(d / 30) === 1 ? ' mes' : ' meses');
};
// 🧹 el LUGAR que sale de un afiche a veces es una frase entera («Te esperamos el jueves 10/12»): eso no es un lugar
const lugarBueno = (l) => {
  const s = String(l || '').trim();
  return s && s.length <= 48 && !/esperamos|inscrip|premio|cupos?\b|\d{1,2}\/\d{1,2}|https?:|@/i.test(s) ? s : '';
};
const igUrl = (ig) => 'https://www.instagram.com/' + encodeURIComponent(ig) + '/';
/** «a 12 km», «a 1.300 km»; nada si no se sabe */
const kmTx = (x) => (typeof x === 'number' ? (x < 5 ? 'a menos de 5 km' : 'a ' + num(x < 100 ? x : Math.round(x / 10) * 10) + ' km') : '');

/** la distancia entre dos puntos, en km */
function km(a, b) {
  const R = 6371, r = Math.PI / 180, dLa = (b.la - a.la) * r, dLo = (b.lo - a.lo) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.la * r) * Math.cos(b.la * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const redondo = (d) => (d < 1000 ? Math.round(d / 50) * 50 : Math.round(d / 100) * 100);
const h32 = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; };

/** 🎟️ el CÓDIGO DE LA PLAZA: unas barras que salen de su @ (siempre las mismas para la misma plaza). Adorno de entrada;
 * el link de verdad es el @ que va debajo */
function Codigo({ ig }) {
  const barras = [];
  let x = 0;
  const s = String(ig || 'plaza');
  for (let i = 0; i < 26; i += 1) {
    const c = s.charCodeAt(i % s.length) + i * 7;
    const w = 1 + (c % 3), aire = 1 + ((c >> 2) % 2);
    barras.push(<rect key={i} x={x} y="0" width={w} height="34" />);
    x += w + aire;
  }
  return <svg className="plc-cod-b" viewBox={'0 0 ' + x + ' 34'} preserveAspectRatio="none" aria-hidden="true">{barras}</svg>;
}

/** 🖼️ el logo de una plaza (su foto de Instagram, en R2); sin logo, o si no carga, sus iniciales sobre un color */
const MONO = [['#29B298', '#030304'], ['#E41373', '#FFFFFF'], ['#F2B705', '#030304'], ['#3D7BFF', '#FFFFFF'], ['#F6F6F6', '#030304']];
function Logo({ p, cls = 'plc-logo' }) {
  const [mal, setMal] = useState('');
  const src = p && p.logo ? R2 + p.logo : '';
  if (src && mal !== src) return <img className={cls} src={src} alt="" loading="lazy" decoding="async" onError={() => setMal(src)} />;
  const n = limpio((p && p.nombre) || '?').replace(/[^\p{L}\p{N} ]/gu, '').trim();
  const ini = (n.split(/\s+/).filter((w) => w.length > 2).slice(0, 2).map((w) => w[0]).join('') || n.slice(0, 2)).toUpperCase();
  const [fondo, tinta] = MONO[h32(n) % MONO.length];
  return <span className={cls + ' mono'} style={{ background: fondo, color: tinta }} aria-hidden="true">{ini}</span>;
}

// 🎨 MÁS COLOR, PERO MEDIDO (Dlx, 06/12/2026: «quizás un poco más de personalización? siento que todo es muy apagado»;
// a la maqueta A/B/C, «La C pero tampoco exageres con el color»). Dos fuentes, las dos de un dato y ninguna a mano:
//   · lo TUYO (tu ciudad en el título y sus cintas) va con los colores de TU país (`colores_pais.json`, de las banderas
//     del repo: `herramientas/colores_pais.py`);
//   · cada PLAZA lleva el color de su logo (`p.col`, lo saca el motor de las plazas al bajar el logo), o el de su país.
// La regla para no exagerar (el «accent ladder» de Taste): el color lleno va en UNA marca chica por pieza (el talón de la
// entrada, el borde de la credencial, la franja de las del mes); las áreas, apenas teñidas. Medido en la captura: ver
// NOVEDADES.
const rgbDe = (h) => [1, 3, 5].map((i) => parseInt(String(h).slice(i, i + 2), 16) / 255);
const lumi = (h) => { const c = rgbDe(h).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
/** la tinta que se lee encima de un color: negro o blanco, el de más contraste */
const tintaDe = (h) => ((lumi(h) + 0.05) / 0.05 >= 1.05 / (lumi(h) + 0.05) ? '#030304' : '#FFFFFF');
const colPais = (cc) => (COL_PAIS[cc] || [])[0] || '';
// 🎚️ todos los colores de plaza en la MISMA franja de luz y croma (OKLCH L .68–.74, C .09–.17): ninguno grita más que otro,
// todos se leen sobre negro y llevan tinta negra encima. Y lejos del magenta y del verde de la Liga (±22°), para que el color
// de una plaza nunca se confunda con el de la marca.
const _lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const _gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
function aOk(hex) {
  const [r, g, b] = rgbDe(hex).map(_lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), q = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * q, A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * q, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * q;
  return [L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360];
}
function deOk(L, C, H) {
  for (let c = C; c >= 0; c -= 0.01) {
    const A = c * Math.cos((H * Math.PI) / 180), B = c * Math.sin((H * Math.PI) / 180);
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, q = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * q, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * q, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * q].map(_gam);
    if (rgb.every((v) => v >= -0.001 && v <= 1.001)) return '#' + rgb.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');
  }
  return '#9A9AA0';
}
const MARCA_H = [aOk('#E41373')[2], aOk('#29B298')[2]];
function normal(hex) {
  let [L, C, H] = aOk(hex);
  L = Math.min(0.74, Math.max(0.68, L)); C = Math.min(0.17, Math.max(0.09, C));
  for (const h of MARCA_H) { const d = ((H - h + 540) % 360) - 180; if (Math.abs(d) < 22) H = (h + (d < 0 ? -22 : 22) + 360) % 360; }
  return deOk(L, C, H);
}
/** el color de una plaza según la opción: A, el de su logo (o el de su país si el logo es gris); B, el de su país */
const colDe = (p) => (!p ? '' : p.col || colPais(p.cc));
const estiloDe = (c) => { if (!c) return undefined; const n = normal(c); return { '--pc': n, '--pt': tintaDe(n) }; };

/** 👥 las caras de quienes compiten en la Liga desde un país, al lado de un título (hasta 6 y «+N»), con el link a su página */
function GenteLiga({ liga, cc }) {
  const pa = liga && cc && liga.paisDe ? liga.paisDe(cc) : null;
  if (!pa || !pa.gente || !pa.gente.length) return null;
  const top = pa.gente.slice(0, 6);
  return (
    <a className="plc-gente" href={'#/pais/' + cc} aria-label={pa.gente.length + ' de ' + nomPais(cc) + ' compiten en la Liga'}>
      <span className="plc-gente-c" aria-hidden="true">{top.map((f) => <Cara key={f.k} liga={liga} k={f.k} nombre={f.n} cls="plc-cara" lazy />)}</span>
      <span className="plc-gente-t"><b>{num(pa.gente.length)}</b> de {nomPais(cc)} en la Liga</span>
    </a>
  );
}

// ── el mapa ──────────────────────────────────────────────────────────────────────────────────────────────────────────
function Mapa({ grupos, cc, ciudad, foco, radio, alcance, onPin, onTodo, gps, onUbicar, pidiendo, globo, globoDe, fechas, hoy }) {
  // 📅 LAS DOS COSAS, DISTINTAS (06/12/2026, Dlx: «este mapa es un arma de doble filo: de por sí deberíamos mostrar eventos,
  // pero quizás también las plazas aunque no tengan evento anunciado»). Todas las plazas siguen en el mapa; la ciudad que
  // tiene una fecha en los próximos `PRONTO` días va en magenta y con su día encima. «Con fecha» deja sólo esas
  const [soloFecha, setSoloFecha] = useState(false);
  // 🗺️ las divisiones (provincias, estados) y los lagos: un archivo aparte que se baja recién al acercarse a un país
  const [detalle, setDetalle] = useState(null);
  const fechaDe = (g) => (fechas || {})[g.cc + '|' + g.ciudad] || '';
  const pronto = (f) => !!f && f <= masDias(hoy, PRONTO);
  // el día de la etiqueta: corto, para que entren más sin encimarse («12 DIC», no «SÁB 12 DIC»)
  const diaTx = (f) => { if (f === hoy) return 'HOY'; if (f === masDias(hoy, 1)) return 'MAÑANA'; const d = new Date(f + 'T00:00:00Z'); return d.getUTCDate() + ' ' + corto(MESES[d.getUTCMonth()]).toUpperCase(); };
  const ref = useRef(null);
  const [px, setPx] = useState(0.5);             // píxeles de pantalla por unidad del cuadro: los puntos miden lo mismo siempre
  const [alto, setAlto] = useState(0);            // el alto del mapa en pantalla: la vista de entrada se centra con él
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => { const b = el.getBoundingClientRect(); if (b.width) { setPx(b.width / W); setAlto(Math.round(b.height)); } });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const cerca = cc === CERCA && foco;
  // 📍 SI NO HAY NADA EN TU RADIO, EL MAPA LLEGA HASTA LA MÁS CERCA (07/12/2026: desde Baltimore el círculo de 150 km
  // salía vacío, con «3 plazas» en la lista y la primera a 274 km, afuera del mapa). El círculo sigue siendo tu radio
  const vistaKm = alcance > radio ? alcance * 1.15 : radio;
  // 📍 en «Cerca de ti», el mapa se acerca a tu radio (con un cuarto de aire); si no, al país elegido
  const caja = useMemo(() => {
    if (!cerca) return cc && cc !== CERCA ? cajaPais(cc) : null;
    const [x, y] = punto(foco.lat, foco.lng);
    const r = radioEnCuadro(foco, alcance > radio ? vistaKm : radio * 1.25);
    return [x - r, y - r, x + r, y + r];
  }, [cerca, cc, foco, radio, vistaKm, alcance]);
  const z0 = useMemo(() => acercar(caja), [caja]);
  // 🖐️ EL MAPA SE MUEVE (Dlx, 06/12/2026: «haz el mapa más interactable como zoom in out, mover y ver tu aprox ubicación»):
  // arrastrar mueve, Ctrl + rueda o pellizcar acerca, y los botones + / − / «Tú». La vista arranca en la caja de siempre
  // (tu radio o el país) y vuelve a ella cuando cambia lo elegido. Los puntos y los nombres miden lo mismo a cualquier escala.
  const [z, setZ] = useState(z0);
  const [mueve, setMueve] = useState(false);
  const [aviso, setAviso] = useState(false);
  // en «Cerca de ti» el mapa ARRANCA en ti, con tu radio entero (crítica: la caja de antes dejaba el círculo al borde y dos
  // tercios de mar vacío); en un país, en su caja
  const inicial = () => {
    if (!cerca || !ref.current) return z0;
    const [x, y] = punto(foco.lat, foco.lng);
    const [cx, cy] = centro();
    const s = Math.min(ZOOM_MAX, Math.max(1, (Math.min(cx, cy) * 0.92) / radioEnCuadro(foco, vistaKm)));
    return encuadrar({ s, tx: cx - x * s, ty: cy - y * s });
  };
  // 🖐️ TOCAR UN PUNTO NO MUEVE EL MAPA (07/12/2026, Dlx: «te juro, presiono acá y esto se mueve, no me deja ver qué plaza
  // hay»). Con «Todos» elegido, tocar un punto elige su país (para el cartel), y el cambio de país volvía a encuadrar el
  // mapa en ese país: el punto se iba lejos y el globo quedaba apuntando a la nada. Si el cambio vino de un toque, la
  // vista se queda donde la dejaste; elegir un país en la lista sí la encuadra
  // (una VENTANA y no una marca de un solo uso: el cambio de país mueve la caja y a veces también el alto, y el segundo
  // reencuadre se llevaba el mapa igual)
  const quieto = useRef(0);
  useEffect(() => { if (Date.now() < quieto.current) return; setZ(inicial()); }, [z0, px, alto]); // eslint-disable-line react-hooks/exhaustive-deps
  const gesto = useRef({ ps: new Map(), movio: false, d0: 0, z: null });
  const enCuadro = (e) => { const b = ref.current.getBoundingClientRect(); return [(e.clientX - b.left) / px, (e.clientY - b.top) / px]; };
  const abajo = (e) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    const g = gesto.current;
    g.ps.set(e.pointerId, enCuadro(e)); g.movio = false; g.z = z;
    if (g.ps.size === 2) { const [a, b] = [...g.ps.values()]; g.d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  };
  const mover = (e) => {
    const g = gesto.current;
    if (!g.ps.has(e.pointerId)) return;
    const antes = g.ps.get(e.pointerId), ahora = enCuadro(e);
    if (g.ps.size === 1) {
      const dx = ahora[0] - antes[0], dy = ahora[1] - antes[1];
      // 🖐️ ARRASTRE DESDE LOS 10 PX (eran 5, 06/12/2026): con un mouse o un dedo que tiembla un poco, un toque se tomaba
      // como arrastre: el mapa se corría y el pin no abría (Dlx: «el pin se mueve y se bugea»)
      if (!g.movio && Math.hypot(dx, dy) * px < 10) return;
      if (!g.movio) { g.movio = true; setMueve(true); try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { /* nada */ } }
      g.ps.set(e.pointerId, ahora);
      setZ((v) => encuadrar({ s: v.s, tx: v.tx + dx, ty: v.ty + dy }));
    } else if (g.ps.size === 2) {
      g.ps.set(e.pointerId, ahora);
      const [a, b] = [...g.ps.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (g.d0 > 0) { g.movio = true; setMueve(true); setZ(zoomEn(g.z, d / g.d0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)); }
    }
  };
  const arriba = (e) => { const g = gesto.current; g.ps.delete(e.pointerId); if (!g.ps.size) setTimeout(() => setMueve(false), 0); };
  // un arrastre no es un toque: si el dedo se movió, el punto que quedó abajo no se abre
  const enClick = (e) => { if (gesto.current.movio) { e.stopPropagation(); e.preventDefault(); gesto.current.movio = false; } };
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const rueda = (e) => {
      // la rueda sola sigue bajando la página (si no, el mapa la secuestra); con Ctrl o ⌘, acerca
      if (!e.ctrlKey && !e.metaKey) { setAviso(true); clearTimeout(rueda.t); rueda.t = setTimeout(() => setAviso(false), 1400); return; }
      e.preventDefault();
      setMueve(true); clearTimeout(rueda.m); rueda.m = setTimeout(() => setMueve(false), 220);   // sin la transición: si no, la rueda va atrasada
      const b = el.getBoundingClientRect(), k = px || 0.5;
      setZ((v) => zoomEn(v, Math.exp(-e.deltaY * 0.0022), (e.clientX - b.left) / k, (e.clientY - b.top) / k));
    };
    el.addEventListener('wheel', rueda, { passive: false });
    return () => el.removeEventListener('wheel', rueda);
  }, [px]);
  function centro() { const el = ref.current; const b = el ? el.getBoundingClientRect() : { width: W * px, height: H * px }; return [b.width / 2 / px, b.height / 2 / px]; }
  const zoomBoton = (k) => { const [cx, cy] = centro(); setZ((v) => zoomEn(v, k, cx, cy)); };
  const aTi = () => {
    if (!foco) { if (onUbicar) onUbicar(); return; }
    const [x, y] = punto(foco.lat, foco.lng);
    const [cx, cy] = centro();
    const s = Math.min(ZOOM_MAX, Math.max(1, (Math.min(cx, cy) * 0.92) / radioEnCuadro(foco, vistaKm)));
    setZ(encuadrar({ s, tx: cx - x * s, ty: cy - y * s }));
  };
  const u = 1 / (px * z.s);                       // una unidad de pantalla, en el cuadro ya acercado
  const conPlazas = useMemo(() => new Set(grupos.map((g) => g.cc)), [grupos]);
  // 🎨 cuánto se tiñe cada país, según cuántas plazas tiene (07/12/2026: Estados Unidos, con 7, era la mancha más
  // grande del mapa, del mismo tono que Colombia con 117): de 12 % con una a 28 % desde 100
  const nPais = useMemo(() => { const n = {}; for (const g of grupos) n[g.cc] = (n[g.cc] || 0) + g.vis + g.bloq; return n; }, [grupos]);
  const tinte = (c) => Math.round(12 + 16 * Math.min(1, Math.log10(Math.max(1, nPais[c] || 1)) / 2)) + '%';
  const enCaja = (g) => { if (!caja) return false; const [x, y] = punto(g.lat, g.lng); return x >= caja[0] && x <= caja[2] && y >= caja[1] && y <= caja[3]; };
  // 🏷️ el nombre de cada ciudad del país elegido (o de tu zona), sin encimarse: a la derecha del punto, si choca a la
  // izquierda, y si choca de los dos lados no va (el número y el toque siguen). En píxeles de pantalla
  const lados = useMemo(() => {
    const out = {};
    if (!caja) return out;
    const k = px * z.s;
    const cajas = [];
    const pins = grupos.filter((g) => (cerca ? enCaja(g) : g.cc === cc)).map((g) => { const [x, y] = punto(g.lat, g.lng); return { g, x: x * k, y: y * k }; });
    for (const p of pins) cajas.push([p.x - 14, p.y - 14, p.x + 14, p.y + 14]);
    pins.sort((a, b) => b.g.vis + b.g.bloq - (a.g.vis + a.g.bloq));
    for (const p of pins) {
      const w = p.g.ciudad.length * 7.6 + 4;
      const der = [p.x + 16, p.y - 8, p.x + 16 + w, p.y + 8], izq = [p.x - 16 - w, p.y - 8, p.x - 16, p.y + 8];
      const sinMi = cajas.filter((c) => !(c[0] === p.x - 14 && c[1] === p.y - 14));
      const libre = (b) => !sinMi.some((c) => b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1]);
      const lado = libre(der) ? 'der' : libre(izq) ? 'izq' : '';
      if (lado) { cajas.push(lado === 'der' ? der : izq); out[p.g.cc + '|' + p.g.ciudad] = lado; }
    }
    return out;
  }, [grupos, cc, px, z.s, caja, cerca]); // eslint-disable-line react-hooks/exhaustive-deps
  // 🫧 LOS PUNTOS QUE SE PISAN SE JUNTAN (07/12/2026, Dlx: «mira el mapa… podemos hacerlo aún mejor»). Con todo el mapa a la
  // vista, Colombia, Chile o España eran una pila de círculos encimados donde no se podía tocar ninguno. A la escala de ahora,
  // los que quedan a menos de `JUNTAR` px de pantalla van en un solo círculo con la suma; tocarlo acerca el mapa hasta
  // separarlos. Al máximo de zoom ya no se junta nada (si siguen encimados, es la misma ciudad dos veces)
  const lejos = px * z.s < POR_PAIS;
  useEffect(() => {
    if (lejos || detalle) return undefined;
    let vivo = true;
    import('./plazas_mapa_detalle.json').then((m) => { if (vivo) setDetalle(m.default || m); }).catch(() => {});
    return () => { vivo = false; };
  }, [lejos, detalle]);
  const montones = useMemo(() => {
    const k = px * z.s;
    const vis = grupos.filter((g) => !soloFecha || pronto(fechaDe(g)))
      .map((g) => { const [x, y] = punto(g.lat, g.lng); const f = fechaDe(g); return { g, x, y, n: g.vis + g.bloq, f: pronto(f) && g.vis ? f : '' }; })
      .sort((a, b) => b.n - a.n);
    const out = [];
    const juntar = z.s >= ZOOM_MAX * 0.98 ? 0 : JUNTAR;
    if (k < POR_PAIS) {
      // 🏳️ LEJOS, UNO POR PAÍS (07/12/2026, Dlx: «agruparlos dependiendo del zoom»; con todo el mapa, España eran 25
      // círculos encimados en el recuadro). El punto va en la mediana de sus plazas, con la bandera adentro; los países
      // que igual se pisan (Centroamérica) se juntan entre ellos
      const por = {};
      for (const p of vis) (por[p.g.cc] = por[p.g.cc] || []).push(p);
      const med = (v) => { const o = v.slice().sort((a, b) => a - b); return o[o.length >> 1]; };
      const paises = Object.entries(por).map(([cc, gs]) => ({ cc, gs, x: POLO[cc] ? POLO[cc][0] : med(gs.map((q) => q.x)), y: POLO[cc] ? POLO[cc][1] : med(gs.map((q) => q.y)),
        n: gs.reduce((a, q) => a + q.n, 0), f: gs.reduce((a, q) => (q.f && (!a || q.f < a) ? q.f : a), '') })).sort((a, b) => b.n - a.n);
      // 🌎 CENTROAMÉRICA, UNA SOLA (07/12/2026): de lejos sus países se pisaban y salían dos círculos sin nombre ni
      // bandera; ahora es un punto con su nombre, en el medio, y al tocarlo se acerca a todos
      const ca = paises.filter((q) => CENTROAMERICA.has(q.cc));
      if (ca.length > 1) {
        const n = ca.reduce((a, q) => a + q.n, 0);
        out.push({ x: ca.reduce((a, q) => a + q.x * q.n, 0) / n, y: ca.reduce((a, q) => a + q.y * q.n, 0) / n, n, cc: '', region: 'Centroamérica',
          f: ca.reduce((a, q) => (q.f && (!a || q.f < a) ? q.f : a), ''), gs: ca.flatMap((q) => q.gs) });
      }
      for (const q of paises) {
        if (ca.length > 1 && CENTROAMERICA.has(q.cc)) continue;
        const m = out.find((o) => Math.hypot((o.x - q.x) * k, (o.y - q.y) * k) < 30);
        if (m) { m.gs.push(...q.gs); m.n += q.n; m.cc = ''; if (q.f && (!m.f || q.f < m.f)) m.f = q.f; }
        else out.push({ x: q.x, y: q.y, n: q.n, f: q.f, gs: q.gs, cc: q.cc });
      }
    } else {
      for (const p of vis) {
        const m = juntar ? out.find((o) => Math.hypot((o.x - p.x) * k, (o.y - p.y) * k) < juntar) : null;
        if (m) { m.gs.push(p); m.n += p.n; if (p.f && (!m.f || p.f < m.f)) m.f = p.f; }
        else out.push({ x: p.x, y: p.y, n: p.n, f: p.f, gs: [p] });
      }
    }
    // 🏷️ el día arriba de cada punto con fecha (o abajo, si arriba choca), sin encimarse: primero las fechas más cercanas;
    // la que choca de los dos lados no va, y su punto sigue en magenta
    // el radio de cada punto en pantalla (el mismo que dibuja abajo), para que las etiquetas lo esquiven de verdad
    const rad = (o) => (o.cc ? (o.n >= 100 ? 24 : o.n >= 20 ? 21 : 18) + 3.5 : o.gs.length > 1 ? (o.n >= 100 ? 20 : o.n >= 10 ? 18 : 16) + 4 : o.n >= 10 ? 15 : 13);
    const caja = (o) => { const q = rad(o); return [o.x * k - q, o.y * k - q, o.x * k + q, o.y * k + q]; };
    const cajas = out.map(caja);
    // tu marca («TÚ» y su punto, debajo a la izquierda de donde estás): desde el principio, así las etiquetas la esquivan
    if (foco) { const [tx0, ty0] = punto(foco.lat, foco.lng); cajas.push([tx0 * k - 42, ty0 * k - 10, tx0 * k + 10, ty0 * k + 38]); }
    const choca = (c, mia) => cajas.some((b) => b !== mia && c[0] < b[2] && c[2] > b[0] && c[1] < b[3] && c[3] > b[1]);
    const ponerFechas = (lista) => {
      for (const o of lista.sort((a, b) => (a.f < b.f ? -1 : a.f > b.f ? 1 : 0))) {
        const tx = diaTx(o.f), w = tx.length * 6.6 + 10, cx = o.x * k, d = rad(o) + 12;
        const mia = cajas[out.indexOf(o)];
        const cy = o.y * k, h = d - 6;
        // arriba, abajo, a la derecha o a la izquierda: el primero que esté libre
        const lugares = [[0, -d, [cx - w / 2, cy - d - 9, cx + w / 2, cy - d + 9]], [0, d, [cx - w / 2, cy + d - 9, cx + w / 2, cy + d + 9]],
          [h + w / 2, 0, [cx + h, cy - 9, cx + h + w, cy + 9]], [-h - w / 2, 0, [cx - h - w, cy - 9, cx - h, cy + 9]]];
        const l = lugares.find((x) => !choca(x[2], mia));
        if (l) { o.et = tx; o.etX = l[0]; o.etY = l[1]; cajas.push(l[2]); }
      }
    };
    // 🏷️ primero HOY y MAÑANA (lo más urgente), después el nombre de cada país debajo de su punto (los de más plazas
    // primero; el que choca no va, su bandera sigue) y al final las demás fechas
    const pronto2 = masDias(hoy, 1);
    ponerFechas(out.filter((x) => x.f && x.f <= pronto2));
    // (07/12/2026: Colombia, con 117, se quedaba sin nombre: abajo tenía a Ecuador. Ahora prueba los cuatro lados, como
    // las fechas)
    for (const o of out.filter((x) => x.cc || x.region).sort((a, b) => b.n - a.n)) {
      const w = (o.region || nomPais(o.cc)).length * 7.4 + 6, q = rad(o), cx = o.x * k, cy = o.y * k;
      const lugares = [[0, q + 11, 'middle', [cx - w / 2, cy + q + 2, cx + w / 2, cy + q + 16]],
        [0, -q - 5, 'middle', [cx - w / 2, cy - q - 16, cx + w / 2, cy - q - 2]],
        [q + 4, 4, 'start', [cx + q + 2, cy - 7, cx + q + 6 + w, cy + 7]],
        [-q - 4, 4, 'end', [cx - q - 6 - w, cy - 7, cx - q - 2, cy + 7]]];
      const l = lugares.find((x) => !choca(x[3], cajas[out.indexOf(o)]));
      if (l) { o.nom = true; o.nomX = l[0]; o.nomY = l[1]; o.nomA = l[2]; cajas.push(l[3]); }
    }
    ponerFechas(out.filter((x) => x.f && x.f > pronto2));
    // 🗺️ de cerca, el nombre de cada país en su polo, si entra y no pisa un punto, una fecha ni otro nombre
    out.nombres = [];
    if (k >= POR_PAIS) {
      const lista = AM.paises.map((q) => [q, 1, 0, 0]).concat(ES.paises.map((q) => [q, ES_S, ES_X, ES_Y]));
      const visto = new Set();
      for (const [q, e, ox, oy] of lista.filter(([q, e2]) => q.cc && q.l && !(q.cc === 'fr' && e2 === 1)).sort((a, b) => b[0].l[2] * b[1] - a[0].l[2] * a[1])) {
        // uno por país (Francia viene en varios pedazos), y la Guayana de América no se rotula «Francia»
        if (visto.has(q.cc) || q.l[2] * e * k < 16) continue;
        visto.add(q.cc);
        const x = ox + q.l[0] * e, y = oy + q.l[1] * e, w = nomPais(q.cc).length * 7.6 + 6;
        const c = [x * k - w / 2, y * k - 8, x * k + w / 2, y * k + 8];
        if (!choca(c, null)) { out.nombres.push({ cc: q.cc, x, y }); cajas.push(c); }
      }
    }
    return out;
  }, [grupos, soloFecha, fechas, hoy, px, z.s, foco, conPlazas]); // eslint-disable-line react-hooks/exhaustive-deps
  const juntos = useMemo(() => new Set(montones.filter((m) => m.gs.length > 1).flatMap((m) => m.gs.map((p) => p.g.cc + '|' + p.g.ciudad))), [montones]);
  // tocar un montón: el mapa se acerca hasta que entran todos sus puntos, separados
  const abrirMonton = (m) => {
    const xs = m.gs.map((p) => p.x), ys = m.gs.map((p) => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const [cx, cy] = centro();
    const s = Math.min(ZOOM_MAX, Math.max(z.s * 2.2, Math.min((cx * 1.3) / Math.max(x1 - x0, 1e-3), (cy * 1.3) / Math.max(y1 - y0, 1e-3))));
    setZ(encuadrar({ s, tx: cx - ((x0 + x1) / 2) * s, ty: cy - ((y0 + y1) / 2) * s }));
  };
  // 🎨 cada país con plazas, teñido con el color de su bandera (`colores_pais.json`): el color sale de un dato
  const pais = (p, i, dentro) => (
    <path key={i} d={p.d} className={'plc-p' + (p.cc && p.cc === cc ? ' on' : p.cc && conPlazas.has(p.cc) ? ' hay' : '') + (dentro ? ' es' : '')}
      style={p.cc && conPlazas.has(p.cc) && (COL_PAIS[p.cc] || [])[0] ? { '--pcol': COL_PAIS[p.cc][0], '--pmix': tinte(p.cc) } : undefined} vectorEffect="non-scaling-stroke" />
  );

  const [fx, fy] = foco ? punto(foco.lat, foco.lng) : [0, 0];
  return (
    <div className={'plc-mapa' + (mueve ? ' mueve' : '') + (z.s > 1.01 ? ' cerca' : '')} ref={ref}
      onPointerDown={abajo} onPointerMove={mover} onPointerUp={arriba} onPointerCancel={arriba} onClickCapture={enClick}>
      <svg viewBox={'0 0 ' + W + ' ' + Math.round(H)} role="img"
        aria-label={cerca ? 'Mapa de las plazas a ' + radio + ' km de ti' : cc ? 'Mapa de ' + nomPais(cc) + ' con sus plazas' : 'Mapa de América y España con las plazas'}>
        <g className="plc-z" style={{ transform: 'translate(' + z.tx + 'px,' + z.ty + 'px) scale(' + z.s + ')' }}>
          {AM.paises.map((p, i) => pais(p, i))}
          {detalle && detalle.cuadros && detalle.cuadros.am ? <>
            <path className="plc-lagos" d={detalle.cuadros.am.lagos} vectorEffect="non-scaling-stroke" />
            <path className="plc-div" d={detalle.cuadros.am.div} vectorEffect="non-scaling-stroke" /></> : null}
          <g transform={'translate(' + ES_X + ' ' + ES_Y + ') scale(' + ES_S + ')'}>
            <rect className="plc-recuadro" x="0" y="0" width={ES.proy.w} height={ES.proy.h} vectorEffect="non-scaling-stroke" />
            {ES.paises.map((p, i) => pais(p, 'e' + i, true))}
            {detalle && detalle.cuadros && detalle.cuadros.es ? <>
              <path className="plc-lagos" d={detalle.cuadros.es.lagos} vectorEffect="non-scaling-stroke" />
              <path className="plc-div" d={detalle.cuadros.es.div} vectorEffect="non-scaling-stroke" /></> : null}
          </g>
          {foco ? <circle className="plc-radio" cx={fx} cy={fy} r={radioEnCuadro(foco, radio)} vectorEffect="non-scaling-stroke" /> : null}
          {foco ? (
            <g className={'plc-tu' + (gps ? ' gps' : '')} transform={'translate(' + fx + ' ' + fy + ')'} aria-hidden="true">
              <circle r={7 * u} className="plc-tu-p" />
              <circle r={21 * u} />
              <rect x={-40 * u} y={20 * u} width={26 * u} height={16 * u} />
              <text x={-27 * u} y={32 * u} style={{ fontSize: 11 * u + 'px' }}>TÚ</text>
            </g>
          ) : null}
          {(montones.nombres || []).map((q) => (
            <text key={'n' + q.cc} className={'plc-pais-t' + (conPlazas.has(q.cc) ? '' : ' fuera')} x={q.x} y={q.y}
              style={{ fontSize: 11 * u + 'px', strokeWidth: 3 * u + 'px', letterSpacing: 1.2 * u + 'px' }}>{nomPais(q.cc).toUpperCase()}</text>
          ))}
          {montones.map((m) => {
            if (m.cc) {
              const r = (m.n >= 100 ? 24 : m.n >= 20 ? 21 : 18) * u;
              const abrir = () => abrirMonton(m);
              return (
                <g key={'p' + m.cc} className={'plc-pin pais' + (m.f ? ' fecha' : '')} transform={'translate(' + m.x + ' ' + m.y + ')'}
                  role="button" tabIndex={0} aria-label={nomPais(m.cc) + ': ' + plural(m.n, 'plaza', 'plazas') + '. Acercar'}
                  onClick={abrir} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } }}>
                  <circle r={r + 6 * u} className="plc-pin-toque" />
                  <circle r={r + 3.5 * u} className="plc-pin-anillo" style={{ strokeWidth: 3 * u + 'px' }} />
                  <image href={'/banderas/g/' + m.cc + '.webp'} x={-r} y={-r} width={2 * r} height={2 * r} preserveAspectRatio="xMidYMid slice"
                    className="plc-pin-band" />
                  <circle r={r} className="plc-pin-velo" />
                  <text className="plc-pin-n pais" dy={5 * u} style={{ fontSize: 15 * u + 'px', strokeWidth: 3.5 * u + 'px' }}>{m.n}</text>
                  {m.nom ? <text className="plc-pin-pn" x={m.nomX * u} y={m.nomY * u} textAnchor={m.nomA} style={{ fontSize: 11 * u + 'px', strokeWidth: 3 * u + 'px', letterSpacing: 0.8 * u + 'px' }}>{nomPais(m.cc).toUpperCase()}</text> : null}
                  {m.et ? <g className="plc-pin-dia" transform={'translate(' + m.etX * u + ' ' + m.etY * u + ')'}><rect x={-(m.et.length * 6.6 + 10) * u / 2} y={-8 * u} width={(m.et.length * 6.6 + 10) * u} height={16 * u} />
                    <text dy={4 * u} style={{ fontSize: 10.5 * u + 'px' }}>{m.et}</text></g> : null}
                </g>
              );
            }
            if (m.gs.length > 1) {
              const r = (m.n >= 100 ? 20 : m.n >= 10 ? 18 : 16) * u;
              const abrir = () => abrirMonton(m);
              return (
                <g key={'m' + m.gs[0].g.cc + m.gs[0].g.ciudad} className={'plc-pin monton' + (m.f ? ' fecha' : '')} transform={'translate(' + m.x + ' ' + m.y + ')'}
                  role="button" tabIndex={0} aria-label={(new Set(m.gs.map((q) => q.g.cc)).size > 1 ? plural(new Set(m.gs.map((q) => q.g.cc)).size, 'país', 'países') + ' juntos, '
                    : plural(m.gs.length, 'ciudad', 'ciudades') + ' juntas, ') + plural(m.n, 'plaza', 'plazas') + ': acercar'}
                  onClick={abrir} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } }}>
                  <circle r={r + 5 * u} className="plc-pin-toque" />
                  <circle r={r + 4 * u} className="plc-pin-anillo" style={{ strokeWidth: 2.5 * u + 'px' }} />
                  <circle r={r} className="plc-pin-c" />
                  <text className="plc-pin-n" dy={4.6 * u} style={{ fontSize: 13 * u + 'px' }}>{m.n}</text>
                  {m.nom && m.region ? <text className="plc-pin-pn" x={m.nomX * u} y={m.nomY * u} textAnchor={m.nomA} style={{ fontSize: 11 * u + 'px', strokeWidth: 3 * u + 'px', letterSpacing: 0.8 * u + 'px' }}>{m.region.toUpperCase()}</text> : null}
                  {m.et ? <g className="plc-pin-dia" transform={'translate(' + m.etX * u + ' ' + m.etY * u + ')'}><rect x={-(m.et.length * 6.6 + 10) * u / 2} y={-8 * u} width={(m.et.length * 6.6 + 10) * u} height={16 * u} />
                    <text dy={4 * u} style={{ fontSize: 10.5 * u + 'px' }}>{m.et}</text></g> : null}
                </g>
              );
            }
            const g = m.gs[0].g;
            const [x, y] = [m.x, m.y];
            const conF = !!m.f;
            const n = g.vis + g.bloq;
            const solo = g.vis === 0;
            const sel = ciudad === g.cc + '|' + g.ciudad;
            const r = (n >= 10 ? 15 : 13) * u;
            const toca = () => {
              quieto.current = Date.now() + 1200;
              // ⚓ y LA PÁGINA TAMPOCO SALTA: el país elegido cambia «Lo que viene», que está arriba del mapa (con Colombia se
              // achicaba 360 px), y todo lo de abajo subía de golpe. Se mide el mapa antes y después y se compensa
              const el = ref.current, y0 = el ? el.getBoundingClientRect().top : 0;
              onPin(g, sel);
              // cuadro a cuadro durante ~medio segundo (lo de arriba puede cambiar en más de una vuelta), sin animación, y se
              // suelta si la persona mueve la página
              let n = 0, suelta = false;
              const soltar = () => { suelta = true; };
              window.addEventListener('wheel', soltar, { passive: true, once: true });
              window.addEventListener('touchmove', soltar, { passive: true, once: true });
              const paso = () => {
                if (suelta || !el || !el.isConnected) return;
                const bb = el.getBoundingClientRect(), k = bb.width / (el.offsetWidth || bb.width) || 1;
                const d = (bb.top - y0) / k;
                if (Math.abs(d) > 1) window.scrollBy({ top: d, behavior: 'instant' });
                if ((n += 1) < 32) requestAnimationFrame(paso);
                else { window.removeEventListener('wheel', soltar); window.removeEventListener('touchmove', soltar); }
              };
              requestAnimationFrame(paso);
            };
            return (
              <g key={g.cc + g.ciudad} className={'plc-pin' + (solo ? ' apagado' : '') + (sel ? ' sel' : '') + (conF && !solo ? ' fecha' : '') + (!cerca && cc && cc !== CERCA && g.cc !== cc ? ' otro' : '')}
                transform={'translate(' + x + ' ' + y + ')'} role="button" tabIndex={0}
                aria-label={g.ciudad + ', ' + nomPais(g.cc) + ': ' + plural(n, 'plaza', 'plazas') + (g.bloq ? ', ' + g.bloq + ' tapadas' : '')}
                onClick={toca} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toca(); } }}>
                <circle r={r + 4 * u} className="plc-pin-toque" />
                <circle r={r} className="plc-pin-c" />
                {solo ? <g transform={'scale(' + (0.62 * u) + ') translate(-12 -13)'} className="plc-pin-cand"><rect x="5" y="10.5" width="14" height="10" /><path d="M8 10.5V7a4 4 0 018 0v3.5" /></g>
                  : <text className="plc-pin-n" dy={4.2 * u} style={{ fontSize: 12 * u + 'px' }}>{n}</text>}
                {g.bloq && !solo ? <g transform={'translate(' + r * 0.78 + ' ' + -r * 0.78 + ')'}><circle r={6.5 * u} className="plc-pin-b" />
                  <g transform={'scale(' + (0.36 * u) + ') translate(-12 -14)'} className="plc-pin-cand"><rect x="5" y="10.5" width="14" height="10" /><path d="M8 10.5V7a4 4 0 018 0v3.5" /></g></g> : null}
                {m.f === hoy && !solo ? <circle r={r} className="plc-pin-hoy" style={{ strokeWidth: 2.5 * u + 'px' }} /> : null}
                {m.et && !solo ? (() => {
                  const w = (m.et.length * 6.6 + 10) * u;
                  return <g className="plc-pin-dia" transform={'translate(' + m.etX * u + ' ' + m.etY * u + ')'}><rect x={-w / 2} y={-8 * u} width={w} height={16 * u} />
                    <text dy={4 * u} style={{ fontSize: 10.5 * u + 'px' }}>{m.et}</text></g>;
                })() : null}
                {lados[g.cc + '|' + g.ciudad] && !juntos.has(g.cc + '|' + g.ciudad) ? <text className="plc-pin-t" x={(lados[g.cc + '|' + g.ciudad] === 'der' ? 1 : -1) * (r + 6 * u)} dy={4 * u}
                  textAnchor={lados[g.cc + '|' + g.ciudad] === 'der' ? 'start' : 'end'} style={{ fontSize: 12.5 * u + 'px', strokeWidth: 3.5 * u + 'px' }}>{g.ciudad}</text> : null}
              </g>
            );
          })}
        </g>
      </svg>
      <div className="plc-mapa-arriba">
        {cc ? <button type="button" className="plc-mapa-todo" onClick={onTodo}><Ico n="mundo" t={16} /> Ver todo el mapa</button> : null}
        <div className="plc-mapa-filtro" role="group" aria-label="Qué mostrar en el mapa">
          <button type="button" aria-pressed={!soloFecha} onClick={() => setSoloFecha(false)}>Todas</button>
          <button type="button" aria-pressed={soloFecha} onClick={() => setSoloFecha(true)}>Con fecha</button>
        </div>
      </div>
      <div className="plc-mapa-zoom" role="group" aria-label="Mover el mapa">
        <button type="button" onClick={() => zoomBoton(1.8)} aria-label="Acercar" disabled={z.s >= ZOOM_MAX}>+</button>
        <button type="button" onClick={() => zoomBoton(1 / 1.8)} aria-label="Alejar" disabled={z.s <= 1.001}>−</button>
        <button type="button" className="plc-mz-tu" onClick={aTi} aria-label={foco ? 'Ir a tu ubicación aproximada' : 'Usar mi ubicación'} disabled={pidiendo}><Ico n="mira" t={18} /></button>
        {ref.current && (Math.abs(z.s - inicial().s) > 0.01 || Math.abs(z.tx - inicial().tx) > 1) ? <button type="button" className="plc-mz-vuelve" onClick={() => setZ(inicial())} aria-label="Volver a la vista de antes">↺</button> : null}
      </div>
      {aviso ? <p className="plc-mapa-aviso" role="status">Ctrl + rueda para acercar · arrastra para mover</p> : null}
      {(() => {
        // 📍 el globo, arriba de su pin si entra; si no, abajo. En el celular (mapa angosto), abajo de todo y a lo ancho
        const g = globo && grupos.find((x) => x.cc + '|' + x.ciudad === globo);
        if (!g || !ref.current) return null;
        const [x, y] = punto(g.lat, g.lng);
        // ⚠️ EN PÍXELES DEL CSS: el rectángulo de pantalla viene escalado si la página tiene zoom (o el navegador escala la
        // vista), y `left`/`top` se ponen en píxeles del CSS. Sin pasar de uno a otro, el globo se salía del mapa
        const r = ref.current.getBoundingClientRect();
        const k = r.width / (ref.current.offsetWidth || r.width) || 1;
        const b = { width: r.width / k, height: r.height / k };
        const sx = ((x * z.s + z.tx) * px) / k, sy = ((y * z.s + z.ty) * px) / k;
        const angosto = b.width < 560;
        const ancho = Math.min(340, b.width - 16);
        // si el pin quedó fuera de lo que se ve (se movió el mapa), el globo va centrado arriba
        const fuera = sx < 0 || sx > b.width || sy < 0 || sy > b.height;
        // 📱 en el celular, una hoja que sube desde abajo de la PANTALLA (no del mapa, que es chico: ahí apenas entraba una
        // plaza y no se veía nada), arriba de la barra de abajo y de lo que flote
        // (sólo en el TELÉFONO: en la compu el mapa también puede ser angosto, y ahí el globo se queda adentro del mapa)
        const telefono = typeof window !== 'undefined' && window.innerWidth < 700;
        const st = angosto && telefono ? { position: 'fixed', left: 8, right: 8, bottom: 'calc(env(safe-area-inset-bottom, 0px) + 84px)', maxHeight: '66vh', zIndex: 40 }
          : angosto ? { left: 8, right: 8, bottom: 8, maxHeight: b.height - 16 }
          : fuera ? { left: Math.max(8, (b.width - ancho) / 2), width: ancho, top: 8, maxHeight: b.height - 16 }
          : { left: Math.max(8, Math.min(b.width - ancho - 8, sx - ancho / 2)), width: ancho,
            // arriba del pin si está en la mitad de abajo; si no, abajo. Con el alto que queda hasta el borde (adentro se desliza)
            ...(sy > b.height / 2 ? { bottom: Math.max(8, b.height - sy + 22), maxHeight: Math.max(160, sy - 30) }
              : { top: Math.max(8, Math.min(b.height - 60, sy + 22)), maxHeight: Math.max(160, b.height - sy - 30) }) };
        return <div className={'plc-globo-w' + (angosto ? ' abajo' : '')} style={st} onPointerDown={(e) => e.stopPropagation()}>{globoDe(g)}</div>;
      })()}
      <div className="plc-mapa-ley" aria-hidden="true"><span><i className="fe" />Con fecha</span><span><i className="ab" />{soloFecha ? 'Abiertas' : 'Sin fecha anunciada'}</span>{montones.some((m) => m.gs.length > 1) ? <span><i className="plc-ley-mon" />Varias ciudades</span> : null}{grupos.some((g) => g.bloq) ? <span><i className="ta" />Tapadas</span> : null}
        {foco ? <span><i className="ra" />{radio} km</span> : null}</div>
    </div>
  );
}

// ── 📤 COMPARTIR LA ENTRADA (Dlx, 06/12/2026, «me gustan todos»): la entrada como imagen (1080×1350, para el feed y las
// historias) armada en un canvas con el afiche y el logo de la plaza (R2 manda CORS para la página, así que se pueden
// dibujar), y se comparte con el menú del teléfono; en la compu, se descarga. Abajo lleva el link de la página.
const cargarImg = (src) => new Promise((ok) => {
  if (!src) { ok(null); return; }
  const im = new Image();
  im.crossOrigin = 'anonymous';
  im.onload = () => ok(im);
  im.onerror = () => ok(null);
  im.src = src;
});
function renglones(ctx, txt, ancho, max) {
  const out = [];
  let linea = '';
  for (const w of String(txt).split(/\s+/)) {
    const prueba = linea ? linea + ' ' + w : w;
    if (ctx.measureText(prueba).width > ancho && linea) { out.push(linea); linea = w; } else linea = prueba;
  }
  if (linea) out.push(linea);
  return out.slice(0, max);
}
async function imagenEntrada(e, nombre, hoy) {
  const W2 = 1080, H2 = 1350;
  const c = document.createElement('canvas');
  c.width = W2; c.height = H2;
  const x = c.getContext('2d');
  try { await document.fonts.ready; } catch (err) { /* sin fuentes: las del sistema */ }
  x.fillStyle = '#0B0B0D'; x.fillRect(0, 0, W2, H2);
  const [af, logo] = await Promise.all([cargarImg(e.img ? R2 + e.img : ''), cargarImg(e.p.logo ? R2 + e.p.logo : '')]);
  if (af) {
    const esc = Math.max(W2 / af.width, 760 / af.height);
    x.drawImage(af, (W2 - af.width * esc) / 2, 0, af.width * esc, af.height * esc);
    x.fillStyle = 'rgba(11,11,13,.55)'; x.fillRect(0, 560, W2, 260);
  }
  const f = fechaDe(e.fecha), esHoy = e.fecha === hoy;
  const y0 = af ? 700 : 300, alto = 520;
  x.save(); x.translate(W2 / 2, y0 + alto / 2); x.rotate(-0.012); x.translate(-W2 / 2, -(y0 + alto / 2));
  x.fillStyle = esHoy ? '#E41373' : '#E2E2DE'; x.fillRect(60, y0, 230, alto);
  x.fillStyle = '#F6F6F6'; x.fillRect(290, y0, 730, alto);
  x.strokeStyle = '#B4B4AC'; x.setLineDash([10, 8]); x.lineWidth = 3; x.beginPath(); x.moveTo(290, y0); x.lineTo(290, y0 + alto); x.stroke(); x.setLineDash([]);
  x.fillStyle = '#0B0B0D'; for (const yy of [y0, y0 + alto]) { x.beginPath(); x.arc(290, yy, 16, 0, Math.PI * 2); x.fill(); }
  x.textAlign = 'center'; x.fillStyle = esHoy ? '#FFFFFF' : '#030304';
  x.font = '700 34px "Barlow Condensed", sans-serif'; x.fillText(DIAS[f.getUTCDay()].slice(0, 3).toUpperCase(), 175, y0 + 170);
  x.font = '900 150px Archivo, sans-serif'; x.fillText(String(f.getUTCDate()), 175, y0 + 320);
  x.font = '700 38px "Barlow Condensed", sans-serif'; x.fillText(MESES[f.getUTCMonth()].slice(0, 3).toUpperCase(), 175, y0 + 380);
  x.textAlign = 'left'; x.fillStyle = esHoy ? '#D0106A' : '#3A3A36';
  x.font = '700 36px "Barlow Condensed", sans-serif';
  x.fillText([esHoy ? 'HOY' : DIAS[f.getUTCDay()].toUpperCase(), e.hora ? e.hora + ' HORA LOCAL' : ''].filter(Boolean).join(' · '), 330, y0 + 80);
  if (logo) x.drawImage(logo, 330, y0 + 110, 110, 110);
  x.fillStyle = '#030304'; x.font = '900 64px Archivo, sans-serif';
  renglones(x, nombre(e.ig).toUpperCase(), 640, 2).forEach((l, i) => x.fillText(l, 330, y0 + (logo ? 290 : 190) + i * 70));
  x.fillStyle = '#3A3A36'; x.font = '500 34px Archivo, sans-serif';
  x.fillText([e.p.ciudad + ', ' + nomPais(e.p.cc), lugarBueno(e.lugar)].filter(Boolean).join(' · ').slice(0, 44), 330, y0 + alto - 60);
  x.restore();
  x.fillStyle = '#F6F6F6'; x.font = '900 46px Archivo, sans-serif'; x.textAlign = 'left';
  x.fillText('PLAZAS CERCA DE TI', 60, H2 - 90);
  x.fillStyle = '#29B298'; x.font = '700 34px "Barlow Condensed", sans-serif'; x.fillText('UNDERLEGENDS.PAGES.DEV · @' + e.ig.toUpperCase(), 60, H2 - 45);
  return new Promise((ok) => c.toBlob((b2) => ok(b2), 'image/png'));
}
async function compartirEntrada(e, nombre, hoy) {
  const b2 = await imagenEntrada(e, nombre, hoy);
  if (!b2) return;
  const archivo = new File([b2], 'plaza-' + e.ig.replace(/[^a-z0-9]/gi, '') + '-' + e.fecha + '.png', { type: 'image/png' });
  const texto = nombre(e.ig) + ' · ' + fechaCorta(e.fecha, hoy) + ' · Plazas cerca de ti';
  if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo], text: texto, url: 'https://underlegends.pages.dev/freestyle-rap/plazas' }); return; } catch (err) { if (err && err.name === 'AbortError') return; }
  }
  const a2 = document.createElement('a');
  a2.href = URL.createObjectURL(b2);
  a2.download = archivo.name;
  document.body.appendChild(a2); a2.click(); a2.remove();
  setTimeout(() => URL.revokeObjectURL(a2.href), 4000);
}

/** 📅 «AGENDAR» (07/12/2026, Dlx: «otras mejoras para la página de plazas»): la fecha, a tu calendario (Google, Apple,
 * Outlook: todos abren un .ics), con un aviso 2 horas antes. La hora es la del afiche, o sea la del lugar, y va «flotante»
 * (sin zona): tu calendario la pone en la tuya, que es la misma si la plaza está cerca. Sin hora, va como día entero.
 * El archivo se arma en el navegador: no pasa por ningún servidor */
function agendarEntrada(e, nombre) {
  const esc = (t) => String(t || '').replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
  const d = e.fecha.replace(/-/g, '');
  const m = /^(\d{1,2})[:.h](\d{2})/.exec(String(e.hora || '').trim());
  let ini, fin;
  if (m) {
    const h = Math.min(23, +m[1]), mi = +m[2];
    const t = new Date(Date.UTC(+e.fecha.slice(0, 4), +e.fecha.slice(5, 7) - 1, +e.fecha.slice(8, 10), h + 3, mi));
    const p2 = (n) => String(n).padStart(2, '0');
    ini = 'DTSTART:' + d + 'T' + p2(h) + p2(mi) + '00';
    fin = 'DTEND:' + t.toISOString().slice(0, 10).replace(/-/g, '') + 'T' + p2(t.getUTCHours()) + p2(t.getUTCMinutes()) + '00';
  } else {
    const t = new Date(Date.UTC(+e.fecha.slice(0, 4), +e.fecha.slice(5, 7) - 1, +e.fecha.slice(8, 10) + 1));
    ini = 'DTSTART;VALUE=DATE:' + d;
    fin = 'DTEND;VALUE=DATE:' + t.toISOString().slice(0, 10).replace(/-/g, '');
  }
  const lugar = [lugarBueno(e.lugar), e.p.ciudad, nomPais(e.p.cc)].filter(Boolean).join(', ');
  const url = e.link || igUrl(e.ig);
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Under Legends//Plazas//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    'UID:' + e.ig.replace(/[^a-z0-9._-]/gi, '') + '-' + d + '@underlegends.pages.dev',
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', ini, fin,
    'SUMMARY:' + esc(nombre(e.ig) + ' · freestyle'), 'LOCATION:' + esc(lugar),
    'DESCRIPTION:' + esc('Plaza de freestyle. El anuncio: ' + url + '\nMás plazas cerca de ti: https://underlegends.pages.dev/freestyle-rap/plazas'),
    'URL:' + url,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(nombre(e.ig) + ' en 2 horas'), 'TRIGGER:-PT2H', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const b = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = 'plaza-' + e.ig.replace(/[^a-z0-9]/gi, '') + '-' + e.fecha + '.ics';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// ── lo que viene: las entradas ───────────────────────────────────────────────────────────────────────────────────────
function Entrada({ e, grande, hoy, cc, nombre }) {
  const f = fechaDe(e.fecha);
  const esHoy = e.fecha === hoy, manana = e.fecha === masDias(hoy, 1);
  const cuando = esHoy ? 'Hoy' : manana ? 'Mañana' : DIAS[f.getUTCDay()];
  // 🕐 la hora es la del AFICHE, o sea la del lugar: la página la dice así y no la pasa a tu zona (no sabemos la de la plaza)
  const k = [cuando, e.hora && !grande ? e.hora + ' hora local' : e.hora, e.cada ? 'cada ' + e.cada : ''].filter(Boolean).join(' · ');
  const donde = [e.p.ciudad + (cc && cc !== CERCA && !e.vecino ? '' : ', ' + nomPais(e.p.cc)), lugarBueno(e.lugar)].filter(Boolean).join(' · ');
  const mas = e.mas.length ? 'Después: ' + e.mas.slice(0, 3).map((s) => fechaCorta(s, hoy)).join(' · ') + (e.mas.length > 3 ? ' y ' + (e.mas.length - 3) + ' más' : '') : '';
  const anio = e.fecha > masDias(hoy, 60) ? f.getUTCFullYear() : '';
  const dist = kmTx(e.p.km);
  return (
    <li className={'plc-en' + (grande ? ' grande con-af' : '') + (esHoy ? ' hoy' : manana ? ' manana' : '') + (e.vecino ? ' vec' : '')} style={estiloDe(colDe(e.p))}>
      <div className="plc-en-talon" aria-hidden="true">
        <span className="plc-en-dsem">{corto(DIAS[f.getUTCDay()])}</span>
        <b>{f.getUTCDate()}</b>
        <span>{corto(MESES[f.getUTCMonth()])}{anio ? ' ' + anio : ''}</span>
        {esHoy && grande ? <span className="plc-sello">Hoy</span> : null}
      </div>
      <div className="plc-en-c">
        {grande ? null : <Logo p={e.p} cls="plc-logo en" />}
        <div className="plc-en-tx">
          {e.vecino ? <p className="plc-en-vec"><Ico n="mundo" t={13} />Cerca · {nomPais(e.vecino.cc)}, a unos {num(e.vecino.d)} km</p> : null}
          <p className="plc-en-k"><span className="plc-sr">{DIAS[f.getUTCDay()]} {f.getUTCDate()} de {MESES[f.getUTCMonth()]}{anio ? ' de ' + anio : ''}. </span>{k}</p>
          {grande && e.hora ? <p className="plc-en-hora" aria-hidden="true">{e.hora}<small>hora local</small></p> : null}
          <h3>{grande ? <Logo p={e.p} cls="plc-logo h" /> : null}{nombre(e.ig)}</h3>
          {donde ? <p className="plc-en-l">{donde}</p> : null}
          {dist ? <p className="plc-en-km">{dist} de ti</p> : null}
          {mas ? <p className="plc-en-mas">{mas}</p> : null}
          <div className="plc-en-pie">
            <span className="plc-en-acc">
              {e.link ? <a className="plc-en-a" href={e.link} target="_blank" rel="noopener noreferrer" aria-label={'El anuncio de ' + nombre(e.ig) + ' en Instagram'}>Ver anuncio</a> : null}
              {lugarBueno(e.lugar) ? <Llegar p={e.p} lugar={lugarBueno(e.lugar)} /> : null}
              <button type="button" className="plc-en-a plc-en-sh" onClick={() => agendarEntrada(e, nombre)} aria-label={'Agendar la fecha de ' + nombre(e.ig) + ' en tu calendario'}><Ico n="reloj" t={14} /> Agendar</button>
              <button type="button" className="plc-en-a plc-en-sh" onClick={() => compartirEntrada(e, nombre, hoy)} aria-label={'Compartir la entrada de ' + nombre(e.ig)}><Ico n="compartir" t={14} /> Compartir</button>
            </span>
            {grande ? (
              <a className="plc-cod" href={igUrl(e.ig)} target="_blank" rel="noopener noreferrer" aria-label={'@' + e.ig + ' en Instagram'}>
                <Codigo ig={e.ig} /><span>@{e.ig}</span></a>
            ) : !e.link ? <a className="plc-en-a" href={igUrl(e.ig)} target="_blank" rel="noopener noreferrer">@{e.ig}</a> : null}
          </div>
        </div>
      </div>
      {grande && e.img ? (
        <a className="plc-en-af" href={e.link || igUrl(e.ig)} target="_blank" rel="noopener noreferrer" aria-label={'El afiche de ' + nombre(e.ig) + ' en Instagram'}>
          <img src={R2 + e.img} alt="" loading="lazy" decoding="async" /></a>
      ) : null}
      {grande && !e.img ? (
        <a className="plc-en-af logo" href={igUrl(e.ig)} target="_blank" rel="noopener noreferrer" aria-label={'@' + e.ig + ' en Instagram'}>
          <Logo p={e.p} cls="plc-logo af" /><span aria-hidden="true">{TIPO[e.p.tipo] || 'Plaza'} · {nomPais(e.p.cc)}</span></a>
      ) : null}
    </li>
  );
}

function Entradas({ items, hoy, cc, nombre, sinFechas, sinTx }) {
  const [todas, setTodas] = useState(false);
  if (!items.length) return null;
  const TOPE = 3;
  // 🧭 si en tu zona (o tu país) nadie anunció nada, no hay entrada grande: la grande es «lo tuyo», y una plaza a 1.700 km no lo es
  if (sinFechas) {
    return (
      <>
        <p className="plc-sinf">{sinTx}</p>
        <ol className="plc-ens-resto">{items.map((e) => <Entrada key={e.ig + e.fecha} e={e} hoy={hoy} cc={cc} nombre={nombre} />)}</ol>
      </>
    );
  }
  const [g, ...resto] = items;
  // una sola entrada chica al lado de la grande quedaba estirada y vacía: va abajo, y la grande ocupa el ancho
  const tira = resto.length === 1 ? [] : resto.slice(0, TOPE), sobran = resto.length === 1 ? resto : resto.slice(TOPE);
  const abajo = resto.length === 1;
  return (
    <>
      <div className={'plc-ens' + (tira.length ? '' : ' solo')}>
        <ol className="plc-ens-g"><Entrada e={g} grande hoy={hoy} cc={cc} nombre={nombre} /></ol>
        {tira.length ? (
          <ol className={'plc-tira' + (tira.length + (sobran.length && !todas ? 1 : 0) > 1 ? ' desliza' : '')} aria-label="Las fechas que siguen">
            {tira.map((e) => <Entrada key={e.ig + e.fecha} e={e} hoy={hoy} cc={cc} nombre={nombre} />)}
            {sobran.length && !todas ? (
              <li className="plc-en-mas-w"><button type="button" className="plc-en plc-en-masb" onClick={() => setTodas(true)}>
                <span className="plc-en-talon" aria-hidden="true"><b>+{sobran.length}</b></span>
                <span className="plc-en-c"><span className="plc-en-tx"><span className="plc-en-k">{sobran.length === 1 ? 'Una plaza más con fecha' : sobran.length + ' plazas más con fecha'}</span>
                  <span className="plc-en-a">Verlas todas</span></span></span></button></li>
            ) : null}
          </ol>
        ) : null}
      </div>
      {(todas || abajo) && sobran.length ? (
        <ol className="plc-ens-resto">{sobran.map((e) => <Entrada key={e.ig + e.fecha} e={e} hoy={hoy} cc={cc} nombre={nombre} />)}</ol>
      ) : null}
    </>
  );
}

// ── la ficha de una plaza: una credencial, con su foto ───────────────────────────────────────────────────────────────
// 🗂️ el archivo de las plazas (06/12/2026, «El archivo de cada plaza»): lo pone la página y lo lee la credencial
const ArchivoCtx = createContext(null);

// 📊 DOS MEDIDORES PARA CADA PLAZA (06/12/2026, Dlx: «cuando hago click en un pin, que ahí muestre la plaza y el evento que va
// a hacerse, nivel de actividad, nivel de calidad, etc.»). Los dos salen de datos que ya están, y cada uno dice de dónde:
//   · ACTIVIDAD: si tiene fecha que viene (o una fija semanal), cuándo publicó por última vez, cuántas fechas pasadas le
//     conocemos (el archivo) y si está entre las del mes. Muy activa / Activa / Tranquila.
//   · CALIDAD (era «Nivel» hasta el 07/12/2026, Dlx: «no lo llames nivel, quizás calidad»): qué tan sólida es la plaza
//     COMO EVENTO, con cuatro señales y no sólo los seguidores: su alcance en Instagram, cuántas fechas le conocemos (que
//     se sostiene en el tiempo), si publica a sus campeones y si es socia de la Liga o una de las del mes.
//     En crecimiento / Sólida / Top. ⚠️ No es una nota de lo que se rapea ahí: eso no lo sabemos, y no se inventa
const CAL_T = ['', 'En crecimiento', 'Sólida', 'Top'];
const ACT_T = ['', 'Tranquila', 'Activa', 'Muy activa'];
function actividad(p, A, prox, hoy) {
  if (!p) return { n: 0, t: '', por: '' };
  let pts = 0;
  const por = [];
  if (prox) { pts += 1; por.push('tiene fecha'); } else if (p.fija) { pts += 0.75; por.push('va todas las semanas'); }
  const d = p.ultimo ? Math.round((fechaDe(hoy) - fechaDe(p.ultimo)) / 864e5) : 999;
  if (d <= 7) { pts += 1; por.push('publicó esta semana'); } else if (d <= 21) { pts += 0.5; por.push('publicó ' + haceTx(p.ultimo, hoy)); }
  const n = (A && A.archivo_n && A.archivo_n[p.ig]) || 0;
  if (n >= 3) { pts += 1; por.push(n + ' fechas que le conocemos'); } else if (n >= 1) pts += 0.5;
  if (A && A.del_mes && A.del_mes[p.ig]) { pts += 0.75; por.push('de las del mes'); }
  const k = pts >= 2.5 ? 3 : pts >= 1.25 ? 2 : 1;
  return { n: k, t: ACT_T[k], por: por.slice(0, 2).join(' · ') };
}
function calidad(p, A) {
  if (!p) return { n: 0, t: '', por: '' };
  const s = p.seguidores || 0;
  // ⚖️ calibrado sobre las 463 del 07/12/2026 (la mediana tiene ~940 seguidores): 214 En crecimiento, 205 Sólida, 44 Top
  let pts = s >= 10000 ? 2 : s >= 5000 ? 1.5 : s >= 2000 ? 1 : s >= 800 ? 0.5 : 0;
  const por = [];
  if (s) por.push(seguidores(s) + ' seguidores');
  const n = (A && A.archivo_n && A.archivo_n[p.ig]) || 0;
  if (n >= 6) { pts += 1; por.push(n + ' fechas hechas'); } else if (n >= 2) { pts += 0.5; por.push(n + ' fechas hechas'); }
  const camp = ((A && A.archivo && A.archivo[p.ig]) || []).filter((x) => x.q === 'campeon').length;
  if (camp) { pts += 0.5; por.push('publica a sus campeones'); }
  if (p.socia) { pts += 0.5; por.push('socia de la Liga'); }
  if (A && A.del_mes && A.del_mes[p.ig]) pts += 0.5;
  if (p.fija) { pts += 0.25; por.push('va todas las semanas'); }
  const k = pts >= 2 ? 3 : pts >= 0.5 ? 2 : 1;
  return { n: k, t: CAL_T[k], por: por.slice(0, 3).join(' · ') };
}
/** Tres rayitas llenas o vacías, con su nombre: el mismo dibujo para los dos medidores */
function Medidor({ et, m, cls = '' }) {
  if (!m || !m.n) return null;
  return (
    <span className={'plc-med ' + cls} title={m.por || undefined}>
      <span className="plc-med-et">{et}</span>
      <span className="plc-med-b" aria-hidden="true">{[1, 2, 3].map((i) => <i key={i} className={i <= m.n ? 'on' : ''} />)}</span>
      <b>{m.t}</b>
    </span>
  );
}
function Historial({ p, hoy }) {
  const A = useContext(ArchivoCtx);
  if (!A || !p) return null;
  const L = (A.archivo && A.archivo[p.ig]) || [];
  const n = (A.archivo_n && A.archivo_n[p.ig]) || L.length;
  if (!L.length) return null;
  return (
    <div className="plc-hist">
      <p className="plc-hist-t">Su historia</p>
      <ul>{L.map((x, i) => (
        <li key={x.f + x.q + i}>
          <span className="plc-hist-f">{fechaCorta(x.f, hoy)}</span>
          {x.q === 'campeon' ? <span className="plc-hist-c">🏆 {x.gan && x.gan.n ? x.gan.n : 'Campeón'}{x.gan && x.gan.ig ? <small> @{x.gan.ig}</small> : null}</span>
            : <span className="plc-hist-c">Hubo fecha</span>}
          {x.link ? <a href={x.link} target="_blank" rel="noopener noreferrer" aria-label="Ver el post en Instagram">Ver</a> : null}
        </li>
      ))}</ul>
      {n > L.length ? <a className="plc-hist-mas" href={PREMIUM}>Con el Pase Premium ves {n - L.length === 1 ? 'la otra' : 'las otras ' + (n - L.length)}</a> : null}
    </div>
  );
}

/** 📍 EL GLOBO DE UN PIN (06/12/2026, Dlx: «cuando hago click en un pin, que ahí muestre la plaza y el evento que va a
 * hacerse, nivel de actividad, nivel de calidad»). Las plazas de esa ciudad, cada una con su próxima fecha (o la fija), sus
 * dos medidores y lo que se hace con ella: ver su ficha, cómo llegar y su Instagram. Hasta `GLOBO_MAX`; el resto, al cartel */
const GLOBO_MAX = 4;
//: a cuántos píxeles de pantalla dos puntos del mapa se juntan en uno
const JUNTAR = 40;
//: con el mapa lejos (menos de esto de píxeles de pantalla por unidad del cuadro), un punto por PAÍS, con su bandera
const POR_PAIS = 1.0;
//: cuántos días adelante cuenta una fecha para destacar su ciudad en el mapa
const PRONTO = 14;
function Globo({ g, plazas, bloq, prox, evDe, hoy, onFicha, onCerrar }) {
  const A = useContext(ArchivoCtx);
  const ver = plazas.slice(0, GLOBO_MAX);
  return (
    <div className="plc-globo" role="dialog" aria-label={'Plazas de ' + g.ciudad}>
      <div className="plc-globo-cab">
        <p><Bandera cc={g.cc} cls="plc-flag" /><b>{g.ciudad}</b>{typeof g.km === 'number' ? <span>{kmTx(g.km)}</span> : null}</p>
        <button type="button" className="plc-globo-x" onClick={onCerrar} aria-label="Cerrar">×</button>
      </div>
      <ul className="plc-globo-l">{ver.map((p) => {
        const f = prox[p.ig];
        const ev = evDe(p.ig);
        const hora = ev && ev.hora ? ev.hora : p.fija && p.fija.hora && f === proximoDia(p.fija.dia, hoy) ? p.fija.hora : '';
        const lugar = lugarBueno(ev && ev.lugar) || (p.fija ? lugarBueno(p.fija.lugar) : '');
        return (
          <li key={p.ig} style={estiloDe(colDe(p))}>
            <div className="plc-globo-p">
              <Logo p={p} cls="plc-logo globo" />
              <div>
                <b>{p.nombre}</b>
                <small>{TIPO[p.tipo] || 'Plaza'}{p.socia ? ' · Socia' : ''}</small>
              </div>
            </div>
            <p className={'plc-globo-f' + (f === hoy ? ' hoy' : '') + (f ? '' : ' sin')}>
              {f ? <><Ico n="reloj" t={14} />{f === hoy ? 'Hoy' : f === masDias(hoy, 1) ? 'Mañana' : fechaCorta(f, hoy)}{hora ? ' · ' + hora : ''}{lugar ? ' · ' + lugar : ''}</>
                : p.fija ? fijaTx(p.fija) : 'Sin fecha anunciada'}
            </p>
            <div className="plc-meds chico"><Medidor et="Actividad" m={actividad(p, A, f, hoy)} /><Medidor et="Calidad" m={calidad(p, A)} /></div>
            <div className="plc-globo-b">
              <button type="button" className="btn blanco chico" onClick={() => onFicha(p)}>Ver la plaza</button>
              {ev && ev.link ? <a className="btn borde chico" href={ev.link} target="_blank" rel="noopener noreferrer">El afiche</a> : null}
              <Llegar p={p} lugar={lugar} boton />
            </div>
          </li>
        );
      })}</ul>
      {plazas.length > GLOBO_MAX ? <button type="button" className="plc-globo-mas" onClick={() => onFicha(null)}>+{plazas.length - GLOBO_MAX} más en el cartel</button> : null}
      {bloq ? <a className="plc-globo-tap" href={PREMIUM}><Ico n="candado" t={13} />{plural(bloq, 'plaza tapada', 'plazas tapadas')}: se destapan con el Pase Premium</a> : null}
    </div>
  );
}

function Ficha({ p, prox, ev, hoy }) {
  const A = useContext(ArchivoCtx);
  if (!p) return null;
  const cuando = prox ? (prox === hoy ? 'Hoy' : prox === masDias(hoy, 1) ? 'Mañana' : fechaCorta(prox, hoy)) : '';
  const hora = ev && ev.hora ? ev.hora : p.fija && p.fija.hora && prox === proximoDia(p.fija.dia, hoy) ? p.fija.hora : '';
  const lugar = lugarBueno(ev && ev.lugar) || (p.fija ? lugarBueno(p.fija.lugar) : '');
  return (
    <div className="plc-ficha" style={estiloDe(colDe(p))}>
      <div className="plc-ficha-cab">
        <Logo p={p} cls="plc-logo ficha" />
        <div>
          <div className="plc-ficha-k"><span className="plc-tipo">{TIPO[p.tipo] || 'Plaza'}</span>{p.socia ? <span className="plc-socia">Socia</span> : null}</div>
          <h3>{p.nombre}</h3>
          <p className="plc-ficha-donde"><Bandera cc={p.cc} cls="plc-flag" />{p.ciudad}, {nomPais(p.cc)}</p>
        </div>
      </div>
      <div className="plc-meds"><Medidor et="Actividad" m={actividad(p, A, prox, hoy)} /><Medidor et="Calidad" m={calidad(p, A)} /></div>
      <dl>
        {cuando ? <><dt>Próxima</dt><dd className={prox === hoy ? 'hoy' : ''}>{cuando}{hora ? ' · ' + hora : ''}</dd></> : null}
        {p.fija && !p.conFechas ? <><dt>Siempre</dt><dd>{fijaTx(p.fija)}</dd></> : null}
        {lugar ? <><dt>Dónde</dt><dd>{lugar}</dd></> : null}
        {typeof p.km === 'number' ? <><dt>Distancia</dt><dd>{kmTx(p.km)} de ti</dd></> : null}
        {p.seguidores ? <><dt>Seguidores</dt><dd>{seguidores(p.seguidores)}</dd></> : null}
        {p.ultimo ? <><dt>Publicó</dt><dd>{haceTx(p.ultimo, hoy)}</dd></> : null}
      </dl>
      <Historial p={p} hoy={hoy} />
      <div className="plc-ficha-b">
        <a className="btn blanco chico" href={igUrl(p.ig)} target="_blank" rel="noopener noreferrer">@{p.ig}</a>
        {ev && ev.link ? <a className="btn borde chico" href={ev.link} target="_blank" rel="noopener noreferrer">Ver anuncio</a> : null}
        <Llegar p={p} lugar={lugar} boton />
      </div>
    </div>
  );
}

/** 🎤 un nombre del cartel: se toca como un botón pero es TEXTO EN LÍNEA (un <button> es una caja: partía el renglón
 * entero y la «/» de después se iba sola al renglón de abajo o quedaba lejos, al borde de la caja) */
function Nom({ cls, activo, hacer, children }) {
  return (
    <span className={cls} role="button" tabIndex={0} aria-pressed={activo === undefined ? undefined : activo} onClick={hacer}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hacer(); } }}>{children}</span>
  );
}

/** las tapadas: cinta encima de los nombres que no se ven (sin el nombre, que no llega; el ancho cambia para que no
 * parezcan un patrón). Hasta 3 cintas y «+N» */
function Tapadas({ n, semilla }) {
  if (!n) return null;
  const cintas = [];
  for (let i = 0; i < Math.min(3, n); i += 1) cintas.push(<span key={i} className="plc-cinta" style={{ width: 64 + ((semilla.length * 3 + i * 5) % 6) * 13 + 'px' }} />);
  return (
    <span className="plc-tapadas" role="img" aria-label={plural(n, 'plaza tapada', 'plazas tapadas')}>
      <span className="plc-tapa1"><Ico n="candado" t={14} />{cintas[0]}</span>{cintas.slice(1)}{n > 3 ? <em>+{n - 3}</em> : null}
    </span>
  );
}

/** 💎 LO QUE DA EL PASE PREMIUM EN PLAZAS (Dlx, 05/12/2026: «debería ser visible para todos, pero necesitamos que el Pase
 * Premium dé cosas aquí»; eligió «Aviso al toque», «Descuento en plazas socias» y «Sellos de plaza»). Todo se ve sin el
 * Pase; esto es lo de más. El aviso ya anda (bot/plazas.js, `avisoPlazas`); los otros dos se anuncian como «Pronto» y se
 * prenden cuando existan (la primera plaza socia; los sellos, cuando estén hechos). */
function PasePlazas({ dc, foco, radio }) {
  const [st, setSt] = useState(null);            // {premium, on} del objeto, o null mientras no se sabe
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const conCuenta = !!(dc && dc.id);
  const pedir = (cuerpo) => fetch('/api/plazas/aviso', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(cuerpo) }).then((r) => r.json().catch(() => ({ error: 'red' })));
  useEffect(() => {
    if (!conCuenta) return undefined;
    let vivo = true;
    pedir({ accion: 'ver' }).then((d) => { if (vivo && d && !d.error) setSt({ premium: !!d.premium, on: !!d.on }); });
    return () => { vivo = false; };
  }, [conCuenta]); // eslint-disable-line react-hooks/exhaustive-deps
  const cambiar = (si) => {
    if (si && !foco) { setError('Primero necesitamos saber dónde estás: toca «Usar mi ubicación».'); return; }
    setOcupado(true);
    setError('');
    pedir(si ? { accion: 'si', lat: foco.lat, lng: foco.lng } : { accion: 'no' }).then((d) => {
      setOcupado(false);
      if (d && !d.error) setSt({ premium: !!d.premium, on: !!d.on });
      else setError(d && d.error === 'premium' ? 'Esto es del Pase Premium.' : d && d.error === 'sin_sesion' ? 'Entra con Discord para prenderlo.' : 'No se pudo. Prueba de nuevo en un rato.');
    });
  };
  const premium = st && st.premium;
  return (
    <div className="plc-pase">
      <div className="plc-pase-cab"><span className="plc-pase-sello">💎 Pase Premium</span><b>En las plazas</b></div>
      <ul className="plc-pase-l">
        <li className="ya"><Ico n="campana" t={18} /><div><b>Aviso al toque</b><span>Cuando una plaza a menos de {radio} km de ti anuncia fecha, te llega a la campana (y al celular, si tienes los avisos prendidos).</span></div></li>
        <li><Ico n="moneda" t={18} /><div><b>Descuento en plazas socias</b><span>En la inscripción de las plazas que se asocien a la Liga.</span><em>Pronto</em></div></li>
        <li><Ico n="premio" t={18} /><div><b>Sellos de plaza</b><span>Marca las plazas donde compites y junta sus sellos en tu perfil, con XP del Pase.</span><em>Pronto</em></div></li>
      </ul>
      <div className="plc-pase-b">
        {!conCuenta ? <><a className="btn verde chico" href={PREMIUM}>Ver el Pase Premium</a><a className="plc-pase-a" href="#/cuenta">Entrar con Discord</a></>
          : !st ? <span className="plc-pase-t">Mirando tu Pase…</span>
            : !premium ? <a className="btn verde chico" href={PREMIUM}>Ver el Pase Premium</a>
              : st.on ? <><span className="plc-pase-t"><Ico n="ok" t={16} /> Te avisamos de las plazas a {radio} km de ti.</span>
                <button type="button" className="plc-pase-a" onClick={() => cambiar(false)} disabled={ocupado}>Apagarlo</button></>
                : <button type="button" className="btn verde chico" onClick={() => cambiar(true)} disabled={ocupado}>{ocupado ? 'Prendiendo…' : 'Avisarme de las fechas nuevas'}</button>}
      </div>
      {error ? <p className="plc-pase-e" role="status">{error}</p> : null}
      {premium && !st.on ? <p className="plc-pase-n">Guardamos sólo tu zona aproximada (unos 11 km), para saber qué te queda cerca. Al apagarlo se borra.</p> : null}
    </div>
  );
}

// ── 📮 ¿FALTA ALGO? AGREGA TU PLAZA Y SUBE TU FECHA (Dlx, 06/12/2026: «tiene que ser enviada desde la página web»). Con la
// cuenta (Entrar con Discord). Lo revisa el motor cada madrugada y a quien lo mandó le llega a la campana. Ver bot/plazas.js
const PAISES_LIGA = ['ar', 'bo', 'cl', 'co', 'cr', 'cu', 'do', 'ec', 'es', 'gt', 'hn', 'mx', 'ni', 'pa', 'pe', 'pr', 'py', 'sv', 'us', 'uy', 've'];
const ERR_ENVIO = { tope: 'Ya mandaste 5 hoy: vuelve mañana.', cuenta: 'Esa cuenta de Instagram no parece válida.', pais: 'Elige un país de la Liga.',
  ciudad: 'Escribe la ciudad.', link: 'Pega el link del post de Instagram (instagram.com/p/…).', sin_sesion: 'Entra con Discord para mandarla.' };
function FaltaAlgo({ dc, plazas, ccDe }) {
  const [modo, setModo] = useState('plaza');
  const [f, setF] = useState({ ig: '', cc: ccDe || '', ciudad: '', que: 'plaza', nombre: '', plaza: '', link: '' });
  const [msg, setMsg] = useState(null);
  const [mis, setMis] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const conCuenta = !!(dc && dc.id);
  const pedir = (ruta, cuerpo) => fetch('/api/plazas/' + ruta, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(cuerpo || {}) }).then((r) => r.json().catch(() => ({ error: 'red' })));
  const verMis = () => pedir('mis-envios').then((d) => { if (d && d.ok) setMis(d.envios); });
  useEffect(() => { if (conCuenta) verMis(); }, [conCuenta]); // eslint-disable-line react-hooks/exhaustive-deps
  const poner = (k) => (ev) => setF(Object.assign({}, f, { [k]: ev.target.value }));
  const mandar = (ev) => {
    ev.preventDefault();
    setOcupado(true);
    setMsg(null);
    const cuerpo = modo === 'plaza' ? { tipo: 'plaza', ig: f.ig, cc: f.cc, ciudad: f.ciudad, que: f.que, nombre: f.nombre } : { tipo: 'fecha', ig: f.plaza, link: f.link };
    pedir('enviar', cuerpo).then((d) => {
      setOcupado(false);
      if (d && d.ok) {
        setMsg({ ok: true, t: d.ya ? 'Ya la tenemos en la fila: la revisamos esta madrugada.' : '¡Gracias! La revisamos esta madrugada y te avisamos en la campana.' });
        setF(Object.assign({}, f, { ig: '', ciudad: '', nombre: '', link: '' }));
        verMis();
      } else setMsg({ ok: false, t: ERR_ENVIO[d && d.error] || 'No se pudo mandar. Prueba de nuevo en un rato.' });
    });
  };
  const ordenadas = plazas.slice().sort((a, b2) => nomPais(a.cc).localeCompare(nomPais(b2.cc), 'es') || a.nombre.localeCompare(b2.nombre, 'es'));
  return (
    <section className="sec plc-envia" aria-labelledby="plc-e">
      <div className="sec-t"><h2 id="plc-e">¿Falta algo?</h2><span className="plc-cuenta">Lo revisamos cada madrugada</span></div>
      <div className="plc-envia-g">
        <div className="plc-envia-tx">
          <p>Si conoces una plaza, liga o colectivo de freestyle que no está, o una fecha que no aparece, mándala. Si se puede leer su Instagram,
            publicó en los últimos 4 meses y es de freestyle, entra al mapa. Te avisamos en la campana.</p>
          <div className="plc-envia-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={modo === 'plaza'} onClick={() => { setModo('plaza'); setMsg(null); }}>Agrega una plaza</button>
            <button type="button" role="tab" aria-selected={modo === 'fecha'} onClick={() => { setModo('fecha'); setMsg(null); }}>Sube una fecha</button>
          </div>
        </div>
        {!conCuenta ? (
          <div className="plc-envia-f"><p className="plc-envia-c">Para mandar una plaza o una fecha, entra con Discord.</p><a className="btn verde chico" href="#/cuenta">Entrar con Discord</a></div>
        ) : (
          <form className="plc-envia-f" onSubmit={mandar}>
            {modo === 'plaza' ? (
              <>
                <label><span>Su Instagram</span><input value={f.ig} onChange={poner('ig')} placeholder="@laplazadetubarrio" required maxLength={120} autoCapitalize="none" autoCorrect="off" /></label>
                <div className="plc-envia-2">
                  <label><span>País</span><select value={f.cc} onChange={poner('cc')} required><option value="">Elige</option>
                    {PAISES_LIGA.map((c) => <option key={c} value={c}>{nomPais(c)}</option>)}</select></label>
                  <label><span>Ciudad</span><input value={f.ciudad} onChange={poner('ciudad')} required maxLength={60} placeholder="Ciudad" /></label>
                </div>
                <div className="plc-envia-2">
                  <label><span>Qué es</span><select value={f.que} onChange={poner('que')}>{['plaza', 'liga', 'colectivo', 'torneo', 'productora'].map((t) => <option key={t} value={t}>{TIPO[t]}</option>)}</select></label>
                  <label><span>Nombre (opcional)</span><input value={f.nombre} onChange={poner('nombre')} maxLength={60} placeholder="Como se llama" /></label>
                </div>
              </>
            ) : (
              <>
                <label><span>La plaza</span><select value={f.plaza} onChange={poner('plaza')} required><option value="">Elige la plaza</option>
                  {ordenadas.map((p) => <option key={p.ig} value={p.ig}>{p.nombre} · {p.ciudad}, {nomPais(p.cc)}</option>)}</select></label>
                <label><span>El link del post con la fecha</span><input value={f.link} onChange={poner('link')} required maxLength={200} placeholder="https://www.instagram.com/p/…" inputMode="url" autoCapitalize="none" /></label>
              </>
            )}
            <button type="submit" className="btn verde chico" disabled={ocupado}>{ocupado ? 'Mandando…' : modo === 'plaza' ? 'Mandar la plaza' : 'Mandar la fecha'}</button>
            {msg ? <p className={'plc-envia-m' + (msg.ok ? ' ok' : '')} role="status">{msg.t}</p> : null}
          </form>
        )}
      </div>
      {mis && mis.length ? (
        <div className="plc-mis"><p className="plc-cerca-t">Lo que mandaste</p>
          <ul>{mis.map((x) => (
            <li key={x.id}><b>@{x.ig}</b><span>{x.tipo === 'plaza' ? 'Plaza' : 'Fecha'}</span>
              <em className={x.estado}>{x.estado === 'ok' ? 'Entró' : x.estado === 'no' ? 'No entró' : 'Por revisar'}</em>{x.motivo ? <small>{x.motivo}</small> : null}</li>
          ))}</ul>
        </div>
      ) : null}
    </section>
  );
}

/** la ubicación de este aparato, si alguna vez se tocó «Usar mi ubicación» (vale 7 días) */
function gpsGuardado() {
  try {
    const g = JSON.parse(localStorage.getItem(GPS_KEY) || 'null');
    return g && Date.now() - g.t < 7 * 864e5 && Number.isFinite(g.lat) && Number.isFinite(g.lng)
      ? { lat: g.lat, lng: g.lng, mano: !!g.mano, nom: g.nom || '' } : null;
  } catch (e) { return null; }
}

// 📍 por qué no anduvo «Exacta», en palabras y con qué hacer (siempre queda «Mi ciudad», que anda en cualquier navegador)
const MOTIVO_GPS = {
  permiso: 'Tu navegador no dio permiso. Actívalo en el candado de la barra de direcciones (Ubicación: Permitir), o toca «Mi ciudad».',
  navegador: 'Tu navegador no pudo ubicarte (pasa en Opera GX, en algunas computadoras sin GPS y adentro de Instagram o Discord). Toca «Mi ciudad».',
  tiempo: 'Tardó demasiado en encontrarte. Prueba de nuevo, o toca «Mi ciudad».',
  inseguro: 'Esta conexión no deja pedir la ubicación. Toca «Mi ciudad».',
};
const sinTildes = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** 🏙️ «MI CIUDAD»: escribes y salen las ciudades que tienen plazas (hasta 8); tocas una y el mapa se centra ahí */
function ElegirCiudad({ grupos, onElegir, onCerrar }) {
  const [q, setQ] = useState('');
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.focus(); }, []);
  const t = sinTildes(q.trim());
  const sale = t.length < 2 ? [] : grupos.filter((g) => sinTildes(g.ciudad).includes(t) || sinTildes(nomPais(g.cc)).startsWith(t))
    .sort((a, b) => (sinTildes(a.ciudad).startsWith(t) ? 0 : 1) - (sinTildes(b.ciudad).startsWith(t) ? 0 : 1) || (b.vis + b.bloq) - (a.vis + a.bloq)).slice(0, 8);
  return (
    <div className="plc-elige">
      <label className="plc-elige-in"><Ico n="buscar" t={16} />
        <input ref={ref} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Escribe tu ciudad" aria-label="Escribe tu ciudad"
          autoComplete="off" onKeyDown={(e) => { if (e.key === 'Escape') onCerrar(); if (e.key === 'Enter' && sale[0]) onElegir(sale[0]); }} />
      </label>
      {sale.length ? <ul className="plc-elige-l">{sale.map((g) => (
        <li key={g.cc + g.ciudad}><button type="button" onClick={() => onElegir(g)}><Bandera cc={g.cc} cls="plc-flag" /><b>{g.ciudad}</b>
          <span>{nomPais(g.cc)} · {plural(g.vis + g.bloq, 'plaza', 'plazas')}</span></button></li>))}</ul>
        : t.length >= 2 ? <p className="plc-elige-no">No hay plazas en una ciudad con ese nombre. Prueba con la más grande cerca de ti.</p> : null}
    </div>
  );
}

/** 🔎 BUSCAR UNA PLAZA (07/12/2026): por su nombre, su @ o su ciudad, entre las que puedes ver. Tocar una abre su ficha en
 * el cartel, como desde el mapa */
function BuscarPlaza({ plazas, onAbrir }) {
  const [q, setQ] = useState('');
  const t = sinTildes(q.trim().replace(/^@/, ''));
  const sale = t.length < 2 ? [] : plazas.filter((p) => sinTildes(p.nombre).includes(t) || sinTildes(p.ig).includes(t) || sinTildes(p.ciudad).startsWith(t))
    .sort((a, b) => (sinTildes(a.nombre).startsWith(t) ? 0 : 1) - (sinTildes(b.nombre).startsWith(t) ? 0 : 1) || (b.seguidores || 0) - (a.seguidores || 0)).slice(0, 8);
  return (
    <div className="plc-busca">
      <label className="plc-elige-in"><Ico n="buscar" t={16} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar una plaza, su @ o su ciudad" aria-label="Buscar una plaza"
          autoComplete="off" onKeyDown={(e) => { if (e.key === 'Escape') setQ(''); if (e.key === 'Enter' && sale[0]) { onAbrir(sale[0]); setQ(''); } }} />
      </label>
      {sale.length ? <ul className="plc-elige-l">{sale.map((p) => (
        <li key={p.ig}><button type="button" onClick={() => { onAbrir(p); setQ(''); }}><Logo p={p} cls="plc-logo busca" /><b>{p.nombre}</b>
          <span><Bandera cc={p.cc} cls="plc-flag" />{p.ciudad}</span></button></li>))}</ul>
        : t.length >= 2 ? <p className="plc-elige-no">Ninguna plaza con ese nombre. ¿Falta la tuya? Más abajo puedes sumarla.</p> : null}
    </div>
  );
}

// ── la página ────────────────────────────────────────────────────────────────────────────────────────────────────────
export function Plazas({ liga, dc }) {
  const [R, setR] = useState(null);
  const [error, setError] = useState(false);
  const yoCc = (liga && liga.yo && liga.yo.cc) || '';
  const [sel, setSel] = useState({ cc: null, ciudad: '' });
  const [elegida, setElegida] = useState('');       // la plaza cuya ficha se ve
  const [todosP, setTodosP] = useState(false);      // en el celular, los países después de los 6 primeros
  const [todosC, setTodosC] = useState(false);      // en el celular, el cartel de «Todos» después de los 6 primeros países
  const [gps, setGps] = useState(gpsGuardado);      // la del botón (redondeada a ~1 km); si no, la aproximada del proxy
  const [gpsEstado, setGpsEstado] = useState('');   // '', 'pide', 'no' (sin permiso o sin señal)
  const [gpsMotivo, setGpsMotivo] = useState('');   // por qué no anduvo: 'permiso', 'navegador', 'tiempo', 'inseguro'
  const [eligiendo, setEligiendo] = useState(false); // «Mi ciudad»: el buscador de ciudades abierto
  const [globo, setGlobo] = useState('');           // la ciudad cuyo globo se ve en el mapa (`cc|ciudad`)
  const [pc, setPc] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(min-width:900px)').matches);
  const quien = (dc && dc.id) || '';
  useEffect(() => {
    let vivo = true;
    setError(false);
    const q = gps ? '?lat=' + gps.lat + '&lng=' + gps.lng : '';
    fetch('/api/plazas' + q, { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => { if (vivo) setR(d && Array.isArray(d.plazas) ? d : { plazas: [], bloqueadas: [], eventos: [], cupo: {} }); })
      .catch(() => { if (vivo) setError(true); });
    return () => { vivo = false; };
  }, [quien, gps]);
  useEffect(() => {
    if (typeof matchMedia === 'undefined') return undefined;
    const m = matchMedia('(min-width:900px)');
    const f = () => setPc(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  const guardarUbicacion = (g) => {
    try { localStorage.setItem(GPS_KEY, JSON.stringify(Object.assign({ t: Date.now() }, g))); } catch (e) { /* sin guardar: igual sirve ahora */ }
    setGpsEstado(''); setGpsMotivo(''); setEligiendo(false);
    setSel({ cc: CERCA, ciudad: '' });
    setGps(g);
  };
  // 📍 LA EXACTA, EN TODOS LOS NAVEGADORES QUE SE PUEDA (07/12/2026, Dlx: «asegúrate que pida en todos los dispositivos y
  // apps, porque en mi Opera GX no funciona»). Tres cosas: (1) la página la tenía APAGADA para todos —`geolocation=()` en
  // bot/paginas/_headers, de cuando no se usaba—; (2) un segundo intento con el GPS si el primero (wifi/red, rápido) no
  // da: Opera GX y otros Chromium sin servicio de ubicación de Google contestan «no disponible» al primero; (3) si igual
  // no hay forma —sin permiso, adentro de Instagram o Discord, un navegador que no ubica— el motivo dicho en palabras y
  // «Mi ciudad», que anda en cualquiera porque no le pide nada al navegador
  const pedirUbicacion = () => {
    if (typeof window !== 'undefined' && window.isSecureContext === false) { setGpsEstado('no'); setGpsMotivo('inseguro'); return; }
    if (!navigator.geolocation) { setGpsEstado('no'); setGpsMotivo('navegador'); return; }
    setGpsEstado('pide'); setGpsMotivo('');
    // 🎯 a 0,01° (~1 km), lo justo para medir la distancia a cada plaza; se queda en este aparato
    const bien = (pos) => guardarUbicacion({ lat: Math.round(pos.coords.latitude * 100) / 100, lng: Math.round(pos.coords.longitude * 100) / 100 });
    const mal = (err) => { setGpsEstado('no'); setGpsMotivo(err && err.code === 1 ? 'permiso' : err && err.code === 3 ? 'tiempo' : 'navegador'); };
    navigator.geolocation.getCurrentPosition(bien, (err) => {
      if (err && err.code === 1) { mal(err); return; }
      navigator.geolocation.getCurrentPosition(bien, mal, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
  };
  // 🏙️ «Mi ciudad»: el punto de una ciudad que ya está en el mapa (la mediana de sus plazas), elegido a mano
  const elegirCiudad = (g) => guardarUbicacion({ lat: Math.round(g.lat * 100) / 100, lng: Math.round(g.lng * 100) / 100, mano: true, nom: g.ciudad });
  const olvidarUbicacion = () => { try { localStorage.removeItem(GPS_KEY); } catch (e) { /* nada */ } setGps(null); setEligiendo(false); };

  const hoy = hoyET();
  const radio = (R && R.radio) || 150;
  const foco = R && R.geo ? R.geo : null;
  // 🌍 sólo los países de la Liga (la lista, el mapa y las cuentas): una plaza de otro lado no tiene dónde ir
  const todas = useMemo(() => (R ? R.plazas.concat(R.bloqueadas || []).filter((p) => PAIS[p.cc]) : []), [R]);
  const paises = useMemo(() => {
    const n = {};
    for (const p of todas) n[p.cc] = (n[p.cc] || 0) + 1;
    const cupo = (R && R.cupo) || {};
    return Object.keys(n).sort((a, b) => n[b] - n[a] || nomPais(a).localeCompare(nomPais(b), 'es'))
      .map((cc) => ({ cc, n: n[cc], ve: R && (R.premium || R.v >= 3) ? n[cc] : (cupo[cc] || [n[cc]])[0] }));
  }, [todas, R]);
  // 📍 lo de tu zona: a menos del radio y, si no hay 3, las 3 más cercanas (lo mismo que abre el Worker sin el Premium)
  const cercaSet = useMemo(() => {
    if (!foco || !R) return new Set();
    const L = R.plazas.filter((p) => typeof p.km === 'number').slice().sort((a, b) => a.km - b.km);
    const s = new Set(L.filter((p) => p.km <= radio).map((p) => p.ig));
    for (const p of L) { if (s.size >= 3) break; s.add(p.ig); }
    return s;
  }, [R, foco, radio]);
  // la vista de entrada: «Cerca de ti» si se sabe dónde estás; si no, tu país; si no, todos
  const cc = sel.cc !== null ? sel.cc : foco ? CERCA : paises.some((p) => p.cc === yoCc) ? yoCc : '';
  const enCerca = cc === CERCA;
  const ciudad = sel.cc !== null ? sel.ciudad : '';
  const elegir = (c, ci) => { setSel({ cc: c, ciudad: ci || '' }); if (c !== cc) setElegida(''); };
  // el país de las caras de la Liga: el elegido, o en «Cerca de ti» el tuyo (o el de la plaza más cercana)
  const ccGente = enCerca ? (yoCc || ((R && R.plazas[0]) || {}).cc || '') : cc;

  const grupos = useMemo(() => {
    const g = {};
    for (const p of todas) {
      if (!PAIS[p.cc]) continue;                  // 🌍 sólo los países de la Liga: una plaza de otro lado no tiene dónde ir
      const k = p.cc + '|' + p.ciudad;
      const x = g[k] || (g[k] = { cc: p.cc, ciudad: p.ciudad, lat: p.lat, lng: p.lng, vis: 0, bloq: 0, km: p.km, las: [], lngs: [] });
      if (p.bloqueada) x.bloq += 1; else x.vis += 1;
      if (typeof p.km === 'number' && !(x.km <= p.km)) x.km = p.km;
      if (Number.isFinite(p.lat) && Number.isFinite(p.lng)) { x.las.push(p.lat); x.lngs.push(p.lng); }
    }
    // 📍 EL PUNTO DE LA CIUDAD ES LA MEDIANA DE SUS PLAZAS (07/12/2026), no el de la primera: cada plaza trae el punto de su
    // afiche, y alguna cae en otra ciudad (una de «Bogotá» y una de «Medellín» tenían el de Cali). Con la primera, la ciudad
    // entera se iba a 300 km; la mediana no se mueve por una que está mal
    const med = (v) => { const o = v.slice().sort((a, b) => a - b); const i = o.length >> 1; return o.length % 2 ? o[i] : (o[i - 1] + o[i]) / 2; };
    for (const x of Object.values(g)) { if (x.las.length) { x.lat = med(x.las); x.lng = med(x.lngs); } delete x.las; delete x.lngs; }
    // los apagados abajo: un pin con candado no tapa a uno que se puede abrir
    return Object.values(g).sort((a, b) => (a.vis ? 1 : 0) - (b.vis ? 1 : 0) || b.lat - a.lat);
  }, [todas]);

  const porIg = useMemo(() => {
    const m = {};
    const conFechas = new Set((R ? R.eventos : []).filter((e) => e.fecha >= hoy).map((e) => e.ig));
    // 📅 si la plaza ANUNCIA sus fechas, mandan las fechas y no su «todos los viernes» (Liga Inmortal: dice viernes y
    // sus afiches traen uno cada tres semanas; el viernes que sumaba la regla fija no lo anunció nadie)
    for (const p of (R ? R.plazas : [])) m[p.ig] = Object.assign({}, p, { conFechas: conFechas.has(p.ig) });
    return m;
  }, [R, hoy]);
  const nombre = (ig) => (porIg[ig] ? porIg[ig].nombre : '@' + ig);
  const enVista = (p) => (enCerca ? cercaSet.has(p.ig) : !cc || p.cc === cc);

  /** las fechas que vienen de lo que se mira (un país, tu zona o todo): UNA entrada por plaza, con sus fechas siguientes */
  const agendaDe = (filtro) => {
    if (!R) return [];
    const it = R.eventos.filter((e) => e.fecha >= hoy && porIg[e.ig] && filtro(porIg[e.ig])).map((e) => Object.assign({ p: porIg[e.ig] }, e));
    for (const p of Object.values(porIg)) {
      if (!p.fija || p.conFechas || !filtro(p)) continue;
      const f = proximoDia(p.fija.dia, hoy);
      if (f) it.push({ ig: p.ig, p, fecha: f, hora: p.fija.hora, lugar: p.fija.lugar, fija: p.fija.dia, link: '' });
    }
    it.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : String(a.hora || '99').localeCompare(String(b.hora || '99'))));
    const visto = {}, out = [];
    for (const e of it) {
      if (visto[e.ig]) { visto[e.ig].mas.push(e.fecha); continue; }
      const x = Object.assign({ mas: [], cada: e.fija || '' }, e);
      visto[e.ig] = x;
      out.push(x);
    }
    out.nFechas = it.length;
    return out;
  };
  const centros = useMemo(() => {
    const c = {};
    for (const p of todas) { const x = c[p.cc] || (c[p.cc] = { la: 0, lo: 0, n: 0 }); x.la += p.lat; x.lo += p.lng; x.n += 1; }
    for (const k of Object.keys(c)) { c[k].la /= c[k].n; c[k].lo /= c[k].n; }
    return c;
  }, [todas]);
  /** los países con plazas más cerca de `c`, con la distancia redondeada */
  const cerca = (c, n) => paises.filter((p) => p.cc !== c && centros[c]).map((p) => ({ cc: p.cc, n: p.n, d: redondo(km(centros[c], centros[p.cc])) }))
    .sort((a, b) => a.d - b.d).slice(0, n);

  const agP = agendaDe(enVista);
  // 🧭 «También cerca» (sólo mirando un país): si tiene menos de 3 plazas con fecha, la próxima de cada país vecino
  const vecinas = [];
  if (cc && !enCerca && agP.length < 3) {
    for (const x of cerca(cc, 6)) { const a = agendaDe((p) => p.cc === x.cc); if (a[0]) vecinas.push(Object.assign({}, a[0], { vecino: x })); if (vecinas.length >= 3 - agP.length) break; }
  }
  // en tu zona sin fechas: las próximas de lo que ves, de la más cercana a la más lejana
  const lejanas = enCerca && !agP.length ? agendaDe((p) => !cercaSet.has(p.ig)).sort((a, b) => (a.p.km || 0) - (b.p.km || 0)).slice(0, 4) : [];
  const agenda = agP.concat(vecinas, lejanas);

  // el cartel: las ciudades como renglones, los nombres por la fecha más próxima
  const prox = useMemo(() => {
    const m = {};
    for (const e of (R ? R.eventos : [])) if (e.fecha >= hoy && (!m[e.ig] || e.fecha < m[e.ig])) m[e.ig] = e.fecha;
    for (const p of Object.values(porIg)) if (p.fija && !p.conFechas) { const f = proximoDia(p.fija.dia, hoy); if (f && (!m[p.ig] || f < m[p.ig])) m[p.ig] = f; }
    return m;
  }, [R, hoy, porIg]);
  const lineas = useMemo(() => {
    const g = {};
    const nP = {};
    for (const p of paises) nP[p.cc] = p.n;
    for (const p of todas) {
      if (enCerca) { if (p.bloqueada || !cercaSet.has(p.ig)) continue; } else if (cc && p.cc !== cc) continue;   // en tu zona, sólo lo de tu zona
      const k = p.cc + '|' + p.ciudad;
      const x = g[k] || (g[k] = { cc: p.cc, ciudad: p.ciudad, vis: [], bloq: 0, km: p.km });
      if (p.bloqueada) x.bloq += 1; else x.vis.push(porIg[p.ig] || p);
      if (typeof p.km === 'number' && !(x.km <= p.km)) x.km = p.km;
    }
    for (const x of Object.values(g)) x.vis.sort((a, b) => (prox[a.ig] || '9').localeCompare(prox[b.ig] || '9') || b.seguidores - a.seguidores);
    const L = Object.values(g);
    if (enCerca) return L.sort((a, b) => (a.km || 0) - (b.km || 0));
    return L.sort((a, b) => nP[b.cc] - nP[a.cc] || a.cc.localeCompare(b.cc) || (b.vis.length + b.bloq) - (a.vis.length + a.bloq) || a.ciudad.localeCompare(b.ciudad, 'es'));
  }, [todas, cc, enCerca, cercaSet, paises, porIg, prox]);
  const primera = (lineas.find((l) => l.vis.length) || { vis: [] }).vis[0];
  // la credencial abre en la plaza de la próxima fecha de lo que se mira (si se ve); si no, en la primera del cartel
  const deFecha = agP[0] && porIg[agP[0].ig] && enVista(porIg[agP[0].ig]) ? agP[0].ig : '';
  const selIg = elegida && porIg[elegida] && enVista(porIg[elegida]) ? elegida : cc && pc ? deFecha || (primera ? primera.ig : '') : '';
  const evDe = (ig) => (R ? R.eventos.find((e) => e.ig === ig && e.fecha === prox[ig]) : null);
  // 📅 la fecha más próxima de cada ciudad (de sus plazas abiertas), para destacarla en el mapa
  const fechasCiudad = useMemo(() => {
    const m = {};
    for (const p of todas) {
      if (p.bloqueada || !prox[p.ig]) continue;
      const k = p.cc + '|' + p.ciudad;
      if (!m[k] || prox[p.ig] < m[k]) m[k] = prox[p.ig];
    }
    return m;
  }, [todas, prox]);

  // 🎯 tocar una ciudad en el mapa la marca en el cartel. ⚠️ YA NO SALTA HASTA ÉL (06/12/2026): desde que el pin abre su
  // globo, el salto se llevaba la pantalla al cartel y el globo quedaba arriba, fuera de la vista. Bajar es «Ver la plaza»
  const cartelRef = useRef(null);
  const irPais = (ev) => { ev.preventDefault(); const el = ev.currentTarget.getRootNode && ev.currentTarget.getRootNode().querySelector('#plc-pais'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  // un pin: en tu zona marca la ciudad sin salir de «Cerca de ti»; mirando todo o un país, va a ese país y a esa ciudad
  const onPin = (g, sel_) => {
    const k = g.cc + '|' + g.ciudad;
    // 📍 el globo se abre en el pin (y se cierra tocándolo otra vez); el cartel sigue marcando la ciudad
    setGlobo((v) => (v === k ? '' : k));
    if (enCerca) elegir(CERCA, sel_ ? '' : k); else elegir(g.cc, sel_ ? '' : k);
  };
  useEffect(() => {
    if (!globo) return undefined;
    const f = (e) => { if (e.key === 'Escape') setGlobo(''); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [globo]);
  const globoDe = (g) => {
    const ps = todas.filter((p) => p.cc === g.cc && p.ciudad === g.ciudad);
    const vis = ps.filter((p) => !p.bloqueada).map((p) => porIg[p.ig] || p)
      .sort((a, b) => (prox[a.ig] || '9').localeCompare(prox[b.ig] || '9') || (b.seguidores || 0) - (a.seguidores || 0));
    return (
      <Globo g={g} plazas={vis} bloq={ps.length - vis.length} prox={prox} evDe={evDe} hoy={hoy} onCerrar={() => setGlobo('')}
        onFicha={(p) => {
          setGlobo('');
          if (p) setElegida(p.ig);
          // al renglón de su ciudad en el cartel (ahí se abre su ficha); si no está, al cartel
          const el = cartelRef.current;
          const lin = el && el.querySelector('[data-ciudad="' + CSS.escape(g.cc + '|' + g.ciudad) + '"]');
          if (lin || el) (lin || el).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: lin ? 'center' : 'start' });
        }} />
    );
  };

  const total = todas.length;
  const nCiudades = new Set(todas.map((p) => p.cc + p.ciudad)).size;
  const nFechas = agendaDe(() => true).nFechas || 0;
  const cupo = (R && R.cupo) || {};
  const nCerca = cercaSet.size;
  // 📏 cuántas hay DE VERDAD en tu radio: «Cerca de ti» abre igual las 3 más cercanas, pero «3 plazas a 150 km» con la
  // primera a 274 km era mentira (07/12/2026)
  const conKm = R ? R.plazas.filter((p) => typeof p.km === 'number' && cercaSet.has(p.ig)) : [];
  const nEnRadio = conKm.filter((p) => p.km <= radio).length;
  const kmMax = conKm.reduce((a, p) => Math.max(a, Math.round(p.km)), 0);
  const fueraRadio = foco && nEnRadio < nCerca;
  const alcance = foco && !nEnRadio && conKm.length ? Math.min(...conKm.map((p) => p.km)) : 0;
  const ve = enCerca ? nCerca : cc ? (R && R.premium ? (paises.find((p) => p.cc === cc) || {}).n : (cupo[cc] || [0])[0]) : (R ? R.plazas.length : 0);
  const de = enCerca ? nCerca : cc ? (paises.find((p) => p.cc === cc) || { n: 0 }).n : total;
  const nTop = !pc && !todosP ? 6 : 99;
  let barras = paises.slice(0, nTop);
  for (const k of [yoCc, enCerca ? '' : cc]) if (k && !barras.some((p) => p.cc === k)) { const q = paises.find((p) => p.cc === k); if (q) barras = [q].concat(barras.slice(0, nTop - 1)); }
  const mx = paises.length ? paises[0].n : 1;
  const ciudadMasCerca = foco && R && R.plazas.length && typeof R.plazas[0].km === 'number' ? R.plazas[0] : null;

  // el renglón de una ciudad del cartel
  const renglon = (l) => {
    const tieneSel = l.vis.some((p) => p.ig === selIg);
    const clave = l.cc + '|' + l.ciudad;
    return (
      <div key={clave}>
        <p className={'plc-linea' + (clave === ciudad ? ' sel' : '')} data-ciudad={clave}>
          <span className="plc-ciu">{l.ciudad}{enCerca && l.cc !== yoCc ? ' · ' + nomPais(l.cc) : ''}{enCerca && typeof l.km === 'number' ? <i>{kmTx(l.km)}</i> : null}</span>
          {l.vis.map((p, i) => {
            const f = prox[p.ig];
            const t = p.seguidores >= 20000 ? ' t1' : p.seguidores >= 5000 ? ' t2' : '';
            return (
              <span key={p.ig + i} className="plc-item" style={estiloDe(colDe(p))}>
                <Nom cls={'plc-nom' + t} activo={p.ig === selIg} hacer={() => setElegida(p.ig === selIg && !pc ? '' : p.ig)}>
                  <Logo p={p} cls="plc-logo n" />{p.nombre}{f ? <small className={f === hoy ? 'hoy' : ''}>{f === hoy ? 'hoy' : f === masDias(hoy, 1) ? 'mañana' : fechaCorta(f, hoy).replace(/^\S+ /, '')}</small> : null}
                </Nom>
              </span>
            );
          })}
          {l.bloq ? <span className="plc-item"><Tapadas n={l.bloq} semilla={l.ciudad} /></span> : null}
        </p>
        {tieneSel && (!pc || !cc) ? <div className="plc-ficha-en"><Ficha p={porIg[selIg]} prox={prox[selIg]} ev={evDe(selIg)} hoy={hoy} /></div> : null}
      </div>
    );
  };
  // las ciudades que sólo tienen plazas tapadas van juntas en una cinta por país: no ocupan un renglón cada una
  const cintaSolas = (ls) => (ls.length ? (
    <p className="plc-linea plc-solas"><span className="plc-ciu osc"><Ico n="candado" t={12} />Tapadas</span>
      {ls.map((l) => <span key={l.ciudad} className="plc-cinta-ciu" data-ciudad={l.cc + '|' + l.ciudad}>{l.ciudad} · {l.bloq}</span>)}</p>
  ) : null);
  let cartel;
  if (enCerca) {
    // 🧭 sólo lo de tu zona (Dlx, 06/12/2026: «eso de más lejos, esa categoría quitarla»): lo de más allá se ve moviendo
    // el mapa o eligiendo un país
    cartel = <>{lineas.map((l) => renglon(l))}</>;
  } else if (cc) {
    const abiertas = lineas.filter((l) => l.vis.length), solas = lineas.filter((l) => !l.vis.length);
    cartel = <>{abiertas.map((l) => renglon(l))}{cintaSolas(solas)}</>;
  } else {
    // sin país elegido: cada país con sus 2 primeras ciudades (1 en el celular) y la puerta a su cartel entero (si no, son metros de lista)
    const porPais = [];
    for (const l of lineas) { const u = porPais[porPais.length - 1]; if (u && u.cc === l.cc) u.ls.push(l); else porPais.push({ cc: l.cc, ls: [l] }); }
    const nGr = pc || todosC ? porPais.length : 6;
    cartel = porPais.slice(0, nGr).map(({ cc: c, ls }) => {
      const ab = ls.filter((l) => l.vis.length);
      const pp = paises.find((p) => p.cc === c) || { n: 0, ve: 0 };
      return (
        <div key={c} className="plc-grupo">
          <p className="plc-grupo-p"><Bandera cc={c} cls="plc-flag" />{nomPais(c)}</p>
          {ab.slice(0, pc ? 2 : 1).map((l) => renglon(l))}
          {ab.length > (pc ? 2 : 1) || ls.length > ab.length ? (
            <button type="button" className="plc-ver" onClick={() => elegir(c, '')}>Ver el cartel de {nomPais(c)}
              <span>{plural(pp.n, 'plaza', 'plazas')}{pp.n > pp.ve ? ', ' + (pp.n - pp.ve) + ' tapadas' : ''}</span></button>
          ) : null}
        </div>
      );
    });
    if (!pc && !todosC && porPais.length > 6) cartel = <>{cartel}<button type="button" className="btn borde chico plc-mas-c" onClick={() => setTodosC(true)}>Ver los {porPais.length} países</button></>;
  }
  const nAbiertasCc = cc && !enCerca ? lineas.filter((l) => l.vis.length).length : 99;
  const tapadasTot = R ? (R.bloqueadas || []).length : 0;
  const destapar = R && !R.premium && tapadasTot && (enCerca || de > ve) ? (
    <div className="plc-destapa">
      <div><b>+{enCerca ? tapadasTot : de - ve} tapadas{enCerca ? ' más lejos' : cc ? ' en ' + nomPais(cc) : ''}</b>
        <p>Sin el Pase ves abiertas las plazas a menos de {radio} km de ti (o las 3 más cercanas). Con el Pase, todas las de todos los países, con sus fechas.</p></div>
      <a className="btn verde" href={PREMIUM}>Destápalas con el Pase Premium</a>
    </div>
  ) : null;
  const titulo = enCerca ? ' cerca de ti' : cc ? ' en ' + nomPais(cc) : '';
  const sinTx = enCerca ? 'Ninguna plaza a menos de ' + radio + ' km de ti anunció fecha todavía; cuando una publique, aparece acá. Mientras, lo más cerca que tiene fecha:'
    : 'Ninguna plaza ' + (cc ? 'de ' + nomPais(cc) + ' ' : '') + 'anunció fecha todavía; cuando una publique, aparece acá. Mientras, lo más cerca que tiene fecha:';

  // 📍 tu escena: tu país (el de tu cuenta, o donde te ubicamos) y tu ciudad (la de la plaza más cerca)
  const ccEsc = yoCc || ccGente || '';
  const [pa, pb] = COL_PAIS[ccEsc] || [];
  const estEsc = pa ? { '--pa': pa, '--pat': tintaDe(pa), '--pb': pb || pa, '--pbt': tintaDe(pb || pa) } : undefined;
  const cercanas = R ? R.plazas.filter((p) => typeof p.km === 'number').slice(0, 7) : [];
  // «Plazas cerca de Paterson» sólo si Paterson está en tu radio: desde Baltimore (a 274 km) no era cerca
  const ciudadEsc = foco && ciudadMasCerca && ciudadMasCerca.km <= radio ? ciudadMasCerca.ciudad : '';
  return (
    <ArchivoCtx.Provider value={R ? { archivo: R.archivo || {}, archivo_n: R.archivo_n || {},
      del_mes: Object.fromEntries((R.del_mes || []).map((x) => [x.ig, x])) } : null}>
    <div className="plc" style={estEsc}>
      <div className="escena plc-esc">
        <header className="plc-cab">
          <div className="plc-cab-tx">
            {ciudadEsc ? (
              <h1 className={'plc-h1 esc' + (pa ? ' col' : '')}><span>Plazas cerca de</span> <span className="plc-h1-ciu" style={{ '--n': Math.max(6, ...ciudadEsc.split(/\s+/).map((w) => w.length)) }}>{ciudadEsc}</span></h1>
            ) : <h1 className="plc-h1"><span>Plazas</span> <span>cerca de ti</span></h1>}
            <p className="plc-sub">Las plazas, ligas y colectivos de freestyle cerca de ti y de toda la región, con sus próximas fechas.
              Salen de lo que publican en Instagram: si una no publicó en 4 meses, no aparece.</p>
            <p className="plc-prev"><a href="#/pro">¿Buscas las FMS o la BDM Gold? Eventos pro</a></p>
            {/* 📍 DOS MANERAS DE UBICARTE (06/12/2026, Dlx: «que hayan 2 opciones, y que con las 2 funcione: la aproximada por
                defecto y la que pide permiso de tu ubicación exacta»). La APROXIMADA sale sola de tu conexión (la ciudad que da
                Cloudflare, a ~11 km) y no pide nada; la EXACTA pide permiso al navegador y mide a ~1 km. Elegir la aproximada
                olvida la exacta de este aparato */}
            {R ? (
              <div className="plc-geo" role="group" aria-label="Cómo te ubicamos">
                <div className="plc-geo-op">
                  <button type="button" aria-pressed={!gps && !eligiendo} onClick={() => { if (gps) olvidarUbicacion(); setEligiendo(false); setGpsEstado(''); setGpsMotivo(''); }}><Ico n="mundo" t={15} />Aproximada</button>
                  <button type="button" aria-pressed={!!gps && !gps.mano} onClick={() => { if (!gps || gps.mano) pedirUbicacion(); }} disabled={gpsEstado === 'pide'}>
                    <Ico n="mira" t={15} />{gpsEstado === 'pide' ? 'Buscando…' : 'Exacta'}</button>
                  <button type="button" aria-pressed={!!(gps && gps.mano) || eligiendo} aria-expanded={eligiendo} onClick={() => setEligiendo((v) => !v)}>
                    <Ico n="plazas" t={15} />Mi ciudad</button>
                </div>
                {eligiendo ? <ElegirCiudad grupos={grupos} onElegir={elegirCiudad} onCerrar={() => setEligiendo(false)} /> : null}
                <span role="status">{gps && gps.mano ? 'Cerca de ' + gps.nom + ', la ciudad que elegiste. Se queda sólo en este aparato, 7 días.'
                  : gps ? 'Con la ubicación de este aparato (a 1 km). Se queda sólo acá, 7 días.'
                  : foco && foco.origen === 'pais' ? 'Te ubicamos por tu país. Con «Exacta» medimos la distancia de verdad.'
                    : foco ? 'Por tu conexión' + (ciudadMasCerca && ciudadMasCerca.km <= 40 ? ', cerca de ' + ciudadMasCerca.ciudad : '') + ' (a unos 10 km).'
                      + (ciudadMasCerca && ciudadMasCerca.km > 40 ? ' La plaza más cerca está en ' + ciudadMasCerca.ciudad + ', a ' + Math.round(ciudadMasCerca.km) + ' km.' : '') + ' Con «Exacta», a 1 km.'
                      : 'No sabemos dónde estás: toca «Exacta» para ver lo que tienes cerca.'}
                {gpsEstado === 'no' ? ' ' + (MOTIVO_GPS[gpsMotivo] || MOTIVO_GPS.navegador) : ''}</span>
              </div>
            ) : null}
          </div>
          {cercanas.length > 2 ? (
            <div className="plc-stk" aria-hidden="true">{cercanas.map((p, i) => (
              <span key={p.ig} className="plc-stk-i" style={{ '--r': ((h32(p.ig) % 15) - 7) + 'deg', '--i': i }}><Logo p={p} cls="plc-logo stk" /></span>))}</div>
          ) : null}
          {R && total ? (
            <dl className="plc-cifras">
              {foco ? (nEnRadio || !alcance ? <div><dt>A {radio} km de ti</dt><dd>{nEnRadio}</dd></div>
                : <div><dt>La más cerca</dt><dd>{Math.round(alcance)} km</dd></div>) : null}
              <div><dt>Plazas</dt><dd>{total}</dd></div>
              <div><dt>Países</dt><dd>{paises.length}</dd></div>
              {!foco ? <div><dt>Ciudades</dt><dd>{nCiudades}</dd></div> : null}
              {nFechas && pc ? <div><dt>Fechas que vienen</dt><dd>{nFechas}</dd></div> : null}
            </dl>
          ) : null}
        </header>
        {R && !agenda.length && enCerca ? (
          <section className="plc-viene" aria-labelledby="plc-v">
            <div className="plc-viene-cab"><h2 id="plc-v">Lo que viene cerca de ti</h2>
              <GenteLiga liga={liga} cc={ccGente} /></div>
            <p className="plc-sinf">Ninguna plaza anunció fecha todavía; cuando una publique, aparece acá.</p>
          </section>
        ) : null}
        {R && agenda.length ? (
          <section className="plc-viene" aria-labelledby="plc-v">
            <div className="plc-viene-cab"><h2 id="plc-v">Lo que viene{titulo}</h2>
              <GenteLiga liga={liga} cc={ccGente} />
              <a href="#plc-pais" onClick={irPais}>{cc ? 'Cambiar' : 'Elegir país'}</a></div>
            <Entradas key={cc} items={agenda} hoy={hoy} cc={cc} nombre={nombre} sinFechas={!agP.length} sinTx={sinTx} />
          </section>
        ) : null}
      </div>

      {error ? <p className="sec plc-nada" role="status">No pude cargar las plazas. Prueba de nuevo en un rato.</p>
        : !R ? <p className="sec plc-nada" role="status">Cargando las plazas…</p>
          : !total ? <p className="sec plc-nada">Todavía no hay plazas para mostrar. Cuando una plaza de tu zona publique en Instagram, aparece acá.</p> : (
            <>
              <section className="sec plc-pais" id="plc-pais" aria-labelledby="plc-p">
                <div className="sec-t"><h2 id="plc-p">{enCerca ? 'Cerca de ti en el mapa' : cc ? nomPais(cc) + ' en el mapa' : 'Elige tu país'}</h2>
                  <span className="plc-cuenta">{enCerca ? (fueraRadio ? (nEnRadio ? plural(nEnRadio, 'plaza', 'plazas') + ' a ' + radio + ' km · ' : '') + 'las ' + nCerca + ' más cerca, hasta ' + kmMax + ' km' : plural(nCerca, 'plaza', 'plazas') + ' a ' + radio + ' km') : cc ? plural(de, 'plaza', 'plazas') + ' en ' + plural(lineas.length, 'ciudad', 'ciudades') : plural(paises.length, 'país', 'países')}</span></div>
                <div className="plc-pais-g">
                  <div>
                    <ol className="plc-bars">
                      {foco ? <li><button type="button" className="cerca" aria-pressed={enCerca} onClick={() => elegir(CERCA, '')}><Ico n="mira" t={18} /><span>Cerca de ti</span><span className="plc-bars-r">{fueraRadio ? 'hasta ' + kmMax : radio} km</span><em>{nCerca}</em></button></li> : null}
                      <li><button type="button" aria-pressed={!cc} onClick={() => elegir('', '')}><Ico n="mundo" t={18} /><span>Todos</span><span /><em>{total}</em></button></li>
                      {barras.map((p) => (
                        <li key={p.cc}><button type="button" aria-pressed={p.cc === cc} onClick={() => elegir(p.cc, '')}>
                          <Bandera cc={p.cc} cls="plc-flag" /><span>{nomPais(p.cc)}</span>
                          <span className="plc-pista" style={{ width: (p.n / mx) * 100 + '%' }}><i style={{ width: (p.ve / p.n) * 100 + '%' }} /></span>
                          <em>{p.ve === p.n ? p.n : p.ve + ' de ' + p.n}</em></button></li>
                      ))}
                    </ol>
                    {!R.premium && tapadasTot ? <p className="plc-bars-ley"><i className="ab" />Abiertas para ti ({radio} km) <i className="ta" />Tapadas, con el Pase</p> : null}
                    {paises.length > nTop ? <button type="button" className="btn borde2 chico plc-mas-p" onClick={() => setTodosP(true)}>Ver los {paises.length} países</button> : null}
                  </div>
                  <div className="plc-mapa-w">
                    <Mapa grupos={grupos} cc={cc} ciudad={ciudad} foco={foco} radio={radio} alcance={alcance} onPin={onPin} onTodo={() => elegir('', '')}
                      gps={!!gps} onUbicar={pedirUbicacion} pidiendo={gpsEstado === 'pide'} globo={globo} globoDe={globoDe}
                      fechas={fechasCiudad} hoy={hoy} />
                    <p className="plc-mapa-pie">Toca un punto para ver sus plazas, la próxima fecha y cómo llegar.</p>
                  </div>
                </div>
              </section>

              {R.del_mes && R.del_mes.length ? (
                <section className="sec plc-mes" aria-labelledby="plc-m">
                  <div className="sec-t"><h2 id="plc-m">Las plazas del mes</h2><span className="plc-cuenta">Las de más movimiento en 30 días</span></div>
                  <ol className="plc-mes-l">{R.del_mes.filter((x) => porIg[x.ig]).map((x, i) => { const p = porIg[x.ig]; return (
                    <li key={x.ig} className={i === 0 ? 'uno' : ''} style={estiloDe(colDe(p))}>
                      <button type="button" onClick={() => { elegir(p.cc, p.cc + '|' + p.ciudad); setElegida(p.ig); }}>
                        <span className="plc-mes-n">{i + 1}</span><Logo p={p} cls="plc-logo mes" />
                        <span className="plc-mes-tx"><b>{p.nombre}</b><span><Bandera cc={p.cc} cls="plc-flag" />{p.ciudad}</span>
                          <em>{[x.fechas ? plural(x.fechas, 'fecha', 'fechas') : '', x.campeones ? plural(x.campeones, 'campeón', 'campeones') : '', x.posts ? plural(x.posts, 'post', 'posts') : ''].filter(Boolean).join(' · ')}</em></span>
                      </button></li>); })}</ol>
                </section>
              ) : null}
              <section className="sec negra plc-cartel" aria-labelledby="plc-c" ref={cartelRef}>
                <div className="sec-t"><h2 id="plc-c">El cartel{titulo}</h2>
                  <GenteLiga liga={liga} cc={ccGente} />
                  <span className="plc-cuenta">{R.premium || enCerca || !tapadasTot ? plural(de, 'plaza', 'plazas') : 'Ves ' + ve + ' de ' + de}</span></div>
                <BuscarPlaza plazas={R.plazas} onAbrir={(p) => {
                  elegir(p.cc, p.cc + '|' + p.ciudad); setElegida(p.ig);
                  setTimeout(() => { const el = cartelRef.current; const lin = el && el.querySelector('[data-ciudad="' + CSS.escape(p.cc + '|' + p.ciudad) + '"]'); if (lin) lin.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); }, 60);
                }} />
                <div className={'plc-cartel-g' + (cc ? '' : ' todos')}>
                  <div className={'plc-lineas' + (cc ? '' : ' todos')}>
                    {cartel}
                    {cc && !enCerca && nAbiertasCc < 3 ? (
                      <div className="plc-cerca"><p className="plc-cerca-t">También cerca</p>
                        {cerca(cc, 3).map((x) => {
                          const L = R.plazas.filter((q) => q.cc === x.cc).slice(0, 4);
                          return (
                            <p key={x.cc} className="plc-linea">
                              <button type="button" className="plc-ciu boton" onClick={() => elegir(x.cc, '')}><Bandera cc={x.cc} cls="plc-flag" />{nomPais(x.cc)} · a unos {num(x.d)} km</button>
                              {L.map((q) => <span key={q.ig} className="plc-item"><Nom cls="plc-nom chico" hacer={() => elegir(x.cc, '')}><Logo p={q} cls="plc-logo n" />{q.nombre}</Nom></span>)}
                              {x.n > L.length ? <span className="plc-mas-n">+{x.n - L.length}</span> : null}
                            </p>
                          );
                        })}
                      </div>
                    ) : null}
                    {cc ? destapar : null}
                    {cc ? <PasePlazas dc={dc} foco={foco} radio={radio} /> : null}
                  </div>
                  {cc && pc ? <div className="plc-ficha-lado"><Ficha p={porIg[selIg]} prox={prox[selIg]} ev={evDe(selIg)} hoy={hoy} /></div> : null}
                </div>
                {cc ? null : destapar}
                {cc ? null : <PasePlazas dc={dc} foco={foco} radio={radio} />}
              </section>
              <FaltaAlgo dc={dc} plazas={R.plazas} ccDe={yoCc || (cc && cc !== CERCA ? cc : '')} />
            </>
          )}
    </div>
    </ArchivoCtx.Provider>
  );
}

// ── 🏆 EVENTOS PRO (Dlx, 05/12/2026: «las FMS no son plazas, son eventos oficiales o eventos pro… deberían tener su perfil
// también y anuncios en la página»; dónde, «en los dos»: dentro de Eventos y en el Ranking Global). FMS, BDM Gold y DEM:
// cada liga con su credencial (su perfil: logo, país, seguidores, Instagram y la próxima fecha) y lo que viene como
// entradas. Los datos son los mismos de Plazas (`/api/plazas`: `pros` y `eventos_pro`, que el motor separa por `tipo: pro`).
const CIRCUITOS = [['FMS', /^FMS\b/i, 'La Freestyle Master Series: las ligas oficiales de cada país'],
  ['BDM Gold', /^(BDM|Batalla de Maestros)/i, 'La Batalla de Maestros: el circuito oficial de torneos'],
  ['DEM', /^DEM\b/i, 'DEM Battles y sus ligas']];
const circuitoDe = (p) => (CIRCUITOS.find(([, re]) => re.test(String(p.nombre || ''))) || ['Otros'])[0];

export function EventosPro() {
  const [R, setR] = useState(null);
  const [error, setError] = useState(false);
  const [gps] = useState(gpsGuardado);
  useEffect(() => {
    let vivo = true;
    const q = gps ? '?lat=' + gps.lat + '&lng=' + gps.lng : '';
    fetch('/api/plazas' + q, { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => { if (vivo) setR(d || {}); }).catch(() => { if (vivo) setError(true); });
    return () => { vivo = false; };
  }, [gps]);
  const hoy = hoyET();
  const pros = useMemo(() => (R && Array.isArray(R.pros) ? R.pros : []), [R]);
  const porIg = useMemo(() => { const m = {}; for (const p of pros) m[p.ig] = p; return m; }, [pros]);
  const nombre = (ig) => (porIg[ig] ? porIg[ig].nombre : '@' + ig);
  const evs = useMemo(() => {
    const it = (R && Array.isArray(R.eventos_pro) ? R.eventos_pro : []).filter((e) => e.fecha >= hoy && porIg[e.ig])
      .map((e) => Object.assign({ p: porIg[e.ig] }, e))
      .sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
    const visto = {}, out = [];
    for (const e of it) {
      if (visto[e.ig]) { visto[e.ig].mas.push(e.fecha); continue; }
      const x = Object.assign({ mas: [], cada: '' }, e);
      visto[e.ig] = x;
      out.push(x);
    }
    return out;
  }, [R, hoy, porIg]);
  const prox = {};
  for (const e of evs) prox[e.ig] = e.fecha;
  const grupos = CIRCUITOS.map(([n, , d]) => [n, d, pros.filter((p) => circuitoDe(p) === n)]).concat([['Otros', '', pros.filter((p) => circuitoDe(p) === 'Otros')]])
    .filter((g) => g[2].length);
  return (
    <div className="plc plc-pro">
      <div className="escena plc-esc">
        <header className="plc-cab">
          <div className="plc-cab-tx">
            <h1 className="plc-h1"><span>Eventos</span> <span>pro</span></h1>
            <p className="plc-sub">Las ligas y los torneos oficiales del freestyle en español (FMS, BDM Gold y DEM), con sus próximas fechas.
              Salen de lo que publican en Instagram.</p>
            <p className="plc-prev"><a href="#/plazas">¿Buscas dónde competir cerca? Plazas cerca de ti</a></p>
          </div>
          {pros.length ? (
            <dl className="plc-cifras">
              <div><dt>Ligas y torneos</dt><dd>{pros.length}</dd></div>
              <div><dt>Países</dt><dd>{new Set(pros.map((p) => p.cc)).size}</dd></div>
              <div><dt>Fechas que vienen</dt><dd>{evs.reduce((t, e) => t + 1 + e.mas.length, 0)}</dd></div>
            </dl>
          ) : null}
        </header>
        {evs.length ? (
          <section className="plc-viene" aria-labelledby="pro-v">
            <div className="plc-viene-cab"><h2 id="pro-v">Lo que viene en lo pro</h2></div>
            <Entradas items={evs} hoy={hoy} cc="" nombre={nombre} sinFechas={false} sinTx="" />
          </section>
        ) : null}
      </div>
      {error ? <p className="sec plc-nada" role="status">No pude cargar los eventos pro. Prueba de nuevo en un rato.</p>
        : !R ? <p className="sec plc-nada" role="status">Cargando los eventos pro…</p>
          : !pros.length ? <p className="sec plc-nada">Todavía no hay ligas pro para mostrar.</p> : (
            <section className="sec negra plc-cartel" aria-labelledby="pro-c">
              {grupos.map(([n, d, L]) => (
                <div key={n} className="plc-pro-g">
                  <div className="sec-t"><h2 id={n === grupos[0][0] ? 'pro-c' : undefined}>{n}</h2><span className="plc-cuenta">{d}</span></div>
                  <div className="plc-pro-fichas">
                    {L.map((p) => <Ficha key={p.ig} p={p} prox={prox[p.ig]} ev={evs.find((e) => e.ig === p.ig)} hoy={hoy} />)}
                  </div>
                </div>
              ))}
            </section>
          )}
    </div>
  );
}
