// 🎬 REELS (24/11/2026). Dlx: «¿y si creamos una opción de reels? Ahí al costado de rankings… que al inicio cargue por
// default unos 5 y que si se sigue se abran 3 más». De las maquetas eligió la E en el celular y la D en la compu: «E celular
// y D computadora», y a la E le sumó «que aún así estén algunos íconos al costado, que haya ese efecto de teatro de YouTube».
//
// 🔑 NADA NUESTRO ENCIMA DEL REPRODUCTOR DE YOUTUBE. Lo piden sus reglas (Required Minimum Functionality: ningún botón,
// texto ni capa delante de ninguna parte del reproductor). Por eso el celular tiene dos estados:
//   · CORRIENDO (modo teatro): el video un poco más chico, la luz de sus colores alrededor y lo nuestro AFUERA del video
//     (las líneas a la izquierda, unos íconos a la derecha, los nombres abajo).
//   · EN PAUSA = EL MENÚ: tocar el video lo pausa (lo hace YouTube y nos avisa); ahí el reproductor se ESCONDE y en su lugar
//     va la miniatura a pantalla completa, con todo el menú encima. ▶ lo vuelve a mostrar donde quedó.
// Nunca hay un elemento nuestro sobre el reproductor a la vista.
//
// 🔑 UN SOLO REPRODUCTOR PARA TODO EL FEED, Y ARRANCA SOLO (8.11, Dlx: «necesito que los 5 reels primero ya estén
// cargados, o sea si uno abre la página de reels, ésta se abre automáticamente»). Al abrir Reels el reproductor se crea
// enseguida y el primero corre SIN SONIDO: los navegadores no dejan que un video suene solo, y mudo sí (en el iPhone,
// además, `playsinline`). Arriba queda «Toca para el sonido». Es la excepción a «nada de YouTube antes de tocar ▶» de
// video.jsx: acá abrir la página ES pedir el video. Para pasar de reel se le manda `loadVideoById`. Se habla con él por postMessage
// (`enablejsapi=1`), sin el script de la API: la CSP no deja cargar scripts de youtube.com.
//
// 🔑 EL ORDEN SIN RECOMENDADOR (el research del 24/11): nunca dos seguidos del mismo canal ni de la misma persona, uno de
// cada cuatro de las plazas, lo ya visto al final y menos del canal que marcaste «No me interesa». Se ven 5 y, cuando te
// acercas al final, se suman 3 (las líneas de la izquierda).
//
// ⚠️ VER REELS NO DA NADA: ni Puntos de Tienda ni misiones (Developer Policies de YouTube, III.F.3.c). El Fuego y Guardar
// viven en este navegador.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Bandera, Cara as CaraLiga, nombrePais } from './piezas.jsx';
import { aQuienSigo, siglaDe } from './liga.js';
import { PREFIJO, migrarReels } from './sigo_global.js';
import { siluetaDe } from './sin_foto.js';
import { abrirVideo } from './video.jsx';
import { bajarArchivo } from './archivo_ul.js';
import { GRUPO, nombre, preparar, useGlobal } from './global.jsx';
import { bajarClips } from './global_datos.js';
import CSS from './css/reels.css?inline';
import { usarCss } from './css.js';

usarCss('reels', CSS);

const ORIGEN_YT = 'https://www.youtube-nocookie.com';
const VER = 5;
const MAS = 3;
const ls = {
  json(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin guardar: vale para esta visita */ } },
};
const L_VISTOS = 'lg:reels-vistos';
// ⏯️ dónde dejaste cada video largo (25/11/2026, Dlx: «sí, hazlo todo», a «seguir viendo en los largos»): {id: segundo}
const L_POS = 'lg:reels-pos';
/** el segundo donde quedó un video largo, o 0 */
export const posDe = (vid) => { const m = ls.json(L_POS, {}); return (m && Number(m[vid])) || 0; };
function guardarPos(vid, seg, dur, fin) {
  if (!vid) return;
  const m = ls.json(L_POS, {});
  // sólo los largos (más de 5 min), pasado el primer medio minuto y sin llegar al final; terminado, se olvida
  if (fin || !(dur > 300) || seg < 30 || seg > dur - 20) { if (m[vid]) { delete m[vid]; ls.set(L_POS, m); } return; }
  m[vid] = Math.floor(seg);
  const ks = Object.keys(m);
  if (ks.length > 60) delete m[ks[0]];
  ls.set(L_POS, m);
}
const L_MENOS = 'lg:reels-menos';
const L_GUARDO = 'lg:reels-guardados';
const L_FUEGO = 'lg:reels-fuego';
// ⭐ a quién sigues: TODOS con el «Seguir» de siempre (`alternarSigo()` de social.js: el navegador y, si entraste, tu
// cuenta). Los de afuera de la Liga, con su clave `g--` (sigo_global.js, 25/11/2026); hasta ahí iban sólo en este
// navegador (`lg:reels-sigo`), y `migrarReels()` los pasa a la lista una vez
const limpio2 = (s) => String(s || '').replace(/[^\p{L}\p{N}\s]/gu, '').trim();
// 🤝 UN SERVIDOR SOCIO TAMBIÉN PUEDE SER «LA GENTE» DE UN VIDEO (Dlx, 25/11/2026: «Yes», a mostrar los shorts de los socios que
// no nombran a nadie de la Liga a nombre de su servidor): `{socio: true, sv, n, k: 'sv:<sigla>'}`. Lleva su logo, su página
// (`#/sv/<sigla>`) y no se sigue (`claveDe()` vacía): seguir es de personas
const puestoDe = (g) => (g.socio ? 'Servidor socio' : g.liga ? 'Liga' + (g.sv ? ' · ' + g.sv : '') : (g.pos ? '#' + g.pos + ' ' : '') + (GRUPO[g.esc] || ''));
// adónde lleva su nombre: su perfil de la Liga o su ficha del Ranking global
const perfilDe = (g) => (g.socio ? '#/sv/' + encodeURIComponent(g.sv) : g.liga ? '#/r/' + g.lk : '#/global/' + g.k);
// la clave con la que se lo sigue en la Liga (los de la Liga, y los del global que también juegan acá: `hk`)
const claveLiga = (g) => (g.socio ? '' : g.liga ? g.lk : g.hk || '');
const claveDe = (g) => (g.socio ? '' : claveLiga(g) || (g.k ? PREFIJO + g.k : ''));
/** si se puede seguir (las personas sí; un servidor socio, no) */
const sigueble = (g) => !!g && !!claveDe(g);
// quién es, para juntar sus reels (los de la Liga y los del global tienen claves de lugares distintos)
const idDe = (g) => (g.socio ? g.k : g.liga ? 'l:' + g.lk : g.k);

// 🎬 LOS SHORTS DE LA LIGA, SU DÍA (Dlx, 24/11/2026: «cada short queda 1 día en la página»). Los arma solo el armador de
// shorts después de cada evento grabado y los deja en R2: `reels/indice.json` (los eventos vigentes) y la `lista.json` de
// cada uno (url del mp4, portada, ronda, quiénes, por qué entró, vence = subido + 24 h). Son NUESTROS archivos, no de
// YouTube: se reproducen con un <video> propio (`useReproductor`) y van primero en «Para ti» y «La Liga» mientras duran.
// Su id es `ul-<evento>-<n>` (bot/avisos.js REEL_ID lo acepta para medir y votar)
const R2 = 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev';
const HOY = new Map();      // id → {mp4, portada, vence}
let pedidoH = null;
const bajarHoy = () => (pedidoH = pedidoH || fetch(R2 + '/reels/indice.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : []))
  .then((ix) => Promise.all((Array.isArray(ix) ? ix : []).filter((e) => e && e.vence > new Date().toISOString().slice(0, 16))
    .map((e) => fetch(e.lista, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : [])).then((xs) => ({ ev: e.ev, xs })).catch(() => null))))
  .then((evs) => evs.filter(Boolean)).catch(() => []));
const RONDA = { octavos: 'Octavos', cuartos: 'Cuartos', semifinales: 'Semifinal', final: 'Final' };
const normN = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
/** los de hoy como reels del feed: la gente de la Liga si está en el archivo de la Liga, si no una ficha con su nombre */
function armarHoy(evs, L) {   // `arch`: un short del archivo (pasó su día): se mira igual, sin la etiqueta de hoy
  const ahora = new Date().toISOString().slice(0, 16);
  const porN = new Map(((L && L.g) || []).map((g) => [normN(g.n), g]));
  const out = [];
  for (const { ev, xs, arch } of evs) {
    (xs || []).forEach((x, j) => {
      if (!x || !x.url || !(x.vence > ahora)) return;
      const vid = 'ul-' + normN(ev).slice(0, 40) + '-' + (j + 1);
      HOY.set(vid, { mp4: x.url, portada: x.portada || '', vence: x.vence });
      const gente = (x.nombres || []).flatMap((n) => String(n).split(' + ')).map((n) => {
        const g = porN.get(normN(n));
        return g ? { k: 'liga:' + g.k, lk: g.k, n: g.n, cc: g.cc || '', sv: g.sv || '', esc: 'liga', liga: true, pos: 0 }
          : { k: 'liga:' + normN(n), lk: normN(n), n, cc: '', sv: x.sv || '', esc: 'liga', liga: true, pos: 0 };
      });
      if (!gente.length) return;
      const t = (RONDA[x.ronda] || x.ronda || '') + ' · ' + (x.evento || '') + ((x.porque || []).length ? ' — ' + x.porque.join(' · ') : '');
      // `dia` y `sv` (02/12/2026): «Lo último» los ordena por día y «Por servidor» los filtra por donde fue el evento
      const dia = x.dia || (String(ev).match(/\d{4}-\d{2}-\d{2}/) || [''])[0];
      out.push({ vid, canal: 'Under Legends', t, ks: gente.map((g) => g.k), gente, orden: -1, ronda: -1, deLiga: true, hoy: !arch, propio: true, vence: x.vence, dia, sv: x.sv || '' });
    });
  }
  return out;
}
/** «quedan 7 h» hasta que vence (en la hora de quien mira) */
const quedan = (vence) => {
  const h = Math.max(0, Math.round((new Date(vence + ':00Z').getTime() - Date.now()) / 3600000));
  return h <= 1 ? 'queda menos de 1 h' : 'quedan ' + h + ' h';
};
const linkDe = (vid) => 'https://underlegends.pages.dev/freestyle-rap/videos/' + vid;

/** todos los shorts, uno por video, con todos los que nombra: los del Ranking global (`/global.json`) y los de los canales de
 *  los socios (`/liga_shorts.json`, bot/liga_shorts.py: la mejora 3, «que la gente se vea entre los pros») */
function armar(X, D, L) {
  const cs = (D && D.cs) || [];
  const m = new Map();
  if (L && Array.isArray(L.g)) {
    const csl = L.cs || [];
    const porL = new Map(L.g.map((g) => [g.k, { k: 'liga:' + g.k, lk: g.k, n: g.n, cc: g.cc || '', sv: g.sv || '', esc: 'liga', liga: true, pos: 0 }]));
    for (const g of L.g) {
      for (const s of g.vs || []) {
        if (m.has(s[0])) continue;
        const ks = [g.k, ...(s[2] || [])].filter((k, j, a) => porL.has(k) && a.indexOf(k) === j);
        m.set(s[0], { vid: s[0], canal: csl[s[1]] || '', t: s[3] || '', ks: ks.map((k) => 'liga:' + k), gente0: ks.map((k) => porL.get(k)), orden: m.size, deLiga: true });
      }
    }
    // 🤝 los de los socios que no nombran a nadie: a nombre del canal (su red) y con el logo y la página de su servidor
    const svn = L.svn || {};
    for (const s of Array.isArray(L.s) ? L.s : []) {
      if (!s || m.has(s[0]) || !s[2]) continue;
      const g = { k: 'sv:' + s[2], sv: s[2], n: csl[s[1]] || svn[s[2]] || s[2], cc: '', esc: 'socio', socio: true, pos: 0 };
      m.set(s[0], { vid: s[0], canal: csl[s[1]] || svn[s[2]] || '', t: s[3] || '', ks: [g.k], gente0: [g], orden: m.size, deLiga: true });
    }
  }
  for (const g of X.G) {
    for (const s of g.vs || []) {
      let r = m.get(s[0]);
      if (!r) { r = { vid: s[0], canal: cs[s[1]] || '', t: s[3] || '', ks: [], orden: m.size }; m.set(s[0], r); }
      if (r.deLiga) continue;
      for (const k of [g.k, ...(s[2] || [])]) if (k && !r.ks.includes(k) && X.porK.has(k)) r.ks.push(k);
    }
  }
  const xs = [...m.values()].map((r) => ({ ...r, gente: r.gente0 || r.ks.map((k) => X.porK.get(k)).filter(Boolean) })).filter((r) => r.gente.length);
  // 🔁 POR RONDAS: uno de cada persona y después el segundo de cada una. En el orden de la tabla, los de Mecha salían uno
  // de cada dos (medido: 3 de los primeros 5)
  const vueltas = new Map();
  for (const r of xs) {
    const k = r.gente[0].k;
    const n = vueltas.get(k) || 0;
    vueltas.set(k, n + 1);
    r.ronda = n;
  }
  xs.sort((a, b) => a.ronda - b.ronda || a.orden - b.orden);
  xs.forEach((r, j) => { r.orden = j; });
  return xs;
}
const deLaLiga = (r) => r.gente.some((g) => g.liga || g.socio);
const dePlaza = (r) => r.gente.some((g) => g.esc !== 'pro');

/** el feed en orden: lo no visto primero, sin repetir canal ni persona seguidos, y uno de cada cuatro de las plazas */
function ordenar(xs, vistos, menos, notas) {
  const v = new Set(vistos);
  const mn = new Set(menos);
  const peso = (r) => (v.has(r.vid) ? 2 : 0) + (mn.has(r.canal) ? 1 : 0);
  // 📊 la nota de cada reel, de lo que mira la gente en la página (`/api/avisos/reels-stats`, los últimos 7 días): los que se
  // ven enteros suben y los que se pasan en los primeros 3 segundos bajan, DENTRO de su ronda (no le gana a la variedad).
  // Con menos de 5 vistas no hay nota: no se sabe
  const nota = (r) => { const x = notas && notas[r.vid]; return x && x[0] >= 5 ? (x[3] - x[2]) / x[0] : 0; };
  const resto = xs.slice().sort((a, b) => peso(a) - peso(b) || a.ronda - b.ronda || nota(b) - nota(a) || a.orden - b.orden);
  const out = [];
  while (resto.length) {
    const ant = out[out.length - 1];
    const quiere = (out.length + 1) % 4 === 0;
    const choca = (r) => ant && (r.canal === ant.canal || r.ks.some((k) => ant.ks.includes(k)));
    const nivel = peso(resto[0]);
    let j = quiere ? resto.findIndex((r) => peso(r) === nivel && dePlaza(r) && !choca(r)) : -1;
    if (j < 0) j = resto.findIndex((r) => !choca(r));
    if (j < 0) j = 0;
    out.push(resto.splice(j, 1)[0]);
  }
  return out;
}

/** la miniatura parada (oar2, 1080×1920); si no existe, la ancha */
function Poster({ vid, cls, alt = '' }) {
  const h = HOY.get(vid);
  if (h) return h.portada ? <img className={cls} alt={alt} src={h.portada} decoding="async" /> : <span className={cls} />;
  return (
    <img className={cls} alt={alt} src={'https://i.ytimg.com/vi/' + vid + '/oar2.jpg'} decoding="async"
      onLoad={(e) => { if (e.currentTarget.naturalWidth <= 120 && !e.currentTarget.dataset.atras) { e.currentTarget.dataset.atras = '1'; e.currentTarget.src = 'https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg'; } }}
      onError={(e) => { if (!e.currentTarget.dataset.atras) { e.currentTarget.dataset.atras = '1'; e.currentTarget.src = 'https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg'; } }} />
  );
}
function Cara({ g, cls, liga }) {
  const [mal, setMal] = useState('');
  // 🤝 un servidor socio: su logo
  if (g.socio) return <img className={cls + ' sv'} alt="" src={liga && liga.logo ? liga.logo(g.sv) : ''} />;
  // los de la Liga, con su cara de la Liga (`Cara` de piezas.jsx: su foto o su inicial)
  if (g.liga && liga) return <span className={cls + ' lg'}><CaraLiga liga={liga} k={g.lk} nombre={g.n} cls="rls-cara-lg" /></span>;
  const src = [g.ft, g.fr].find((u) => u && u !== mal) || '';
  if (src) return <img className={cls} alt="" src={src} onError={() => setMal(src)} />;
  // 🎤 sin foto, la silueta de rapero de las cartas (sin_foto.js, 25/11/2026), como en el Ranking global
  return <img className={cls + ' sil'} alt="" src={siluetaDe(g.n)} />;
}

// ── los íconos, en trazo ──
const I = {
  fuego: <path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3 0-3-1-5 0-8z" />,
  guardar: <path d="M6 3h12v18l-6-4-6 4z" />,
  enviar: <path d="M22 3 11 14M22 3l-7 19-4-8-8-4z" />,
  batalla: <><rect x="2" y="5" width="20" height="14" rx="2" /><path d="m10 9 5 3-5 3z" /></>,
  mas: <><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></>,
  play: <path d="M8 5v14l11-7z" />,
  pausa: <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />,
  arriba: <path d="m18 15-6-6-6 6" />,
  abajo: <path d="m6 9 6 6 6-6" />,
  izq: <path d="m15 6-6 6 6 6" />,
  der: <path d="m9 6 6 6-6 6" />,
  sonido: <><path d="M11 5 6 9H2v6h4l5 4V5z" /><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12" /></>,
  mudo: <><path d="M11 5 6 9H2v6h4l5 4V5z" /><path d="M23 9l-6 6M17 9l6 6" /></>,
  copiar: <path d="M9 9h11v11H9zM5 15V4h11" />,
  listo: <path d="M5 12l5 5 9-10" />,
  no: <><circle cx="12" cy="12" r="9" /><path d="m6 6 12 12" /></>,
  yt: <><rect x="2" y="5" width="20" height="14" rx="3" /><path d="m10 9 5 3-5 3z" /></>,
  persona: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  // 🔎 el buscador (25/11/2026): esta página tiene sus propios íconos y no tenía lupa
  buscar: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
};
function Ico({ n, lleno = false, t = 24 }) {
  const relleno = lleno || n === 'mas' || n === 'play' || n === 'pausa';
  return (
    <svg width={t} height={t} viewBox="0 0 24 24" fill={relleno ? 'currentColor' : 'none'} stroke={n === 'mas' || n === 'play' || n === 'pausa' ? 'none' : 'currentColor'}
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{I[n]}</svg>
  );
}

// ── lo que se mira (la mejora 5): cuántos segundos de cada reel, si se pasó en los primeros 3 y si llegó al final. Se junta en
// el navegador y sale de a tandas (cada 20 s y al irse), como los toques (`contarClic` de App.jsx): un reel no es un pedido.
// Son números de esta página, no de YouTube, y no dan nada a nadie ──
const MIRA = {};
let miraReloj = 0;
function soltarMira() {
  const ks = Object.keys(MIRA);
  if (!ks.length) return;
  const v = {};
  for (const k of ks.slice(0, 30)) { v[k] = MIRA[k]; delete MIRA[k]; }
  const cuerpo = JSON.stringify({ v });
  try {
    if (navigator.sendBeacon && navigator.sendBeacon('/api/avisos/reels-vistos', new Blob([cuerpo], { type: 'application/json' }))) return;
  } catch (e) { /* y por fetch */ }
  fetch('/api/avisos/reels-vistos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: cuerpo, keepalive: true }).catch(() => {});
}
// 👁️ LO VISTO (25/11/2026, Dlx: «cuando ya he visto un reel o video, que aparezca como ya visto en otra sección y que no me
// aparezca»): un video es «visto» cuando corrió 3 segundos o llegó al final, no cuando apareció (pasarlo de largo en un
// segundo no lo esconde). Vale para los shorts, los propios de la Liga y los horizontales: el mismo reproductor. Vive en
// este navegador (`lg:reels-vistos`, los últimos 1500), como Fuego y Guardar; `lg:reels-visto` avisa a la página
export function marcarVisto(vid) {
  if (!vid) return;
  const xs = ls.json(L_VISTOS, []);
  if (xs[xs.length - 1] === vid) return;
  ls.set(L_VISTOS, xs.filter((v) => v !== vid).concat(vid).slice(-1500));
  try { window.dispatchEvent(new CustomEvent('lg:reels-visto', { detail: vid })); } catch (e) { /* sin aviso */ }
}
function anotarMira(vid, seg, fin) {
  if (!vid) return;
  const x = MIRA[vid] || [0, 0, 0];
  x[0] = Math.min(600, x[0] + Math.round(seg));
  x[1] = !fin && seg < 3 ? 1 : x[1];
  x[2] = fin ? 1 : x[2];
  MIRA[vid] = x;
  clearTimeout(miraReloj);
  miraReloj = setTimeout(soltarMira, 20000);
}
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', soltarMira);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') soltarMira(); });
}

// ── el reproductor: uno solo, por postMessage ──
function useReproductor({ alTerminar, alPausar, alCorrer }) {
  const marco = useRef(null);
  const listo = useRef(false);
  const cola = useRef([]);
  const [vid, setVid] = useState('');
  const [mudo, setMudo] = useState(false);
  const [nacioMudo, setNacioMudo] = useState(false);
  // ⏯️ LOS CONTROLES PROPIOS (01/12/2026, Trelok: «reproducción estilo reproductor de YouTube: bajar volumen de ahí mismo,
  // parar el video»). Lo que muestran sale de lo que el reproductor avisa (`infoDelivery` de YouTube, los eventos del
  // <video> nuestro): el estado (1 corre, 2 en pausa, 0 terminó, 3 cargando), el segundo, la duración y el volumen
  const [est, setEst] = useState(-1);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  const [vol, setVol] = useState(100);
  const cb = useRef({ alTerminar, alPausar, alCorrer });
  cb.current = { alTerminar, alPausar, alCorrer };
  // 📊 el reel que está puesto, desde cuándo corre y cuánto lleva
  const mira = useRef({ vid: '', desde: 0, seg: 0, fin: false });
  // ⏯️ el segundo y la duración que dice YouTube (`infoDelivery`), para «seguir viendo» los largos
  const pos = useRef({ vid: '', t: 0, dur: 0 });
  // 👁️ a los 3 s de correr el mismo video, visto (ver `marcarVisto`)
  const reloj3 = useRef(0);
  const visto3 = () => {
    clearTimeout(reloj3.current);
    const v = mira.current.vid;
    reloj3.current = setTimeout(() => { if (mira.current.vid === v) marcarVisto(v); }, 3000);
  };
  useEffect(() => () => clearTimeout(reloj3.current), []);
  const cerrarMira = () => {
    const m = mira.current;
    if (!m.vid) return;
    if (pos.current.vid === m.vid) guardarPos(m.vid, pos.current.t, pos.current.dur, m.fin);
    const seg = m.seg + (m.desde ? (Date.now() - m.desde) / 1000 : 0);
    if (seg > 0 || m.fin) anotarMira(m.vid, seg, m.fin);
    mira.current = { vid: '', desde: 0, seg: 0, fin: false };
  };
  useEffect(() => () => cerrarMira(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const manda = (func, args = []) => {
    const w = marco.current && marco.current.contentWindow;
    if (!w || !listo.current) { cola.current.push([func, args]); return; }
    w.postMessage(JSON.stringify({ event: 'command', func, args, id: 'rls', channel: 'widget' }), ORIGEN_YT);
  };
  useEffect(() => {
    const oye = (e) => {
      if (e.origin !== ORIGEN_YT || !marco.current || e.source !== marco.current.contentWindow) return;
      let d = null;
      try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (x) { return; }
      if (!d) return;
      if (d.event === 'onReady' || d.event === 'initialDelivery') {
        listo.current = true;
        const xs = cola.current.splice(0);
        for (const [f, a] of xs) manda(f, a);
      }
      const st = d.event === 'onStateChange' ? d.info : (d.event === 'infoDelivery' && d.info && typeof d.info.playerState === 'number' ? d.info.playerState : null);
      const m = mira.current;
      if (st === 1 && !m.desde) { m.desde = Date.now(); visto3(); }
      if (st === 2) clearTimeout(reloj3.current);
      if (st === 0) marcarVisto(m.vid);
      if ((st === 0 || st === 2) && m.desde) { m.seg += (Date.now() - m.desde) / 1000; m.desde = 0; }
      if (st === 0) m.fin = true;
      if (st === 0) cb.current.alTerminar();
      else if (st === 2) cb.current.alPausar();
      else if (st === 1) cb.current.alCorrer();
      if (d.info && typeof d.info.muted === 'boolean') setMudo(d.info.muted);
      if (st != null) setEst(st);
      // al cuarto de segundo: más fino no se ve en la barra y sería un dibujo por cada aviso
      if (d.info && typeof d.info.currentTime === 'number') setT(Math.floor(d.info.currentTime * 4) / 4);
      if (d.info && typeof d.info.duration === 'number' && d.info.duration > 0) setDur(d.info.duration);
      if (d.info && typeof d.info.volume === 'number') setVol(Math.round(d.info.volume));
      if (d.info && typeof d.info.currentTime === 'number' && m.vid) {
        pos.current = { vid: m.vid, t: d.info.currentTime, dur: typeof d.info.duration === 'number' && d.info.duration ? d.info.duration : pos.current.dur };
      }
    };
    window.addEventListener('message', oye);
    return () => window.removeEventListener('message', oye);
  }, []);
  const alCargar = () => {
    const w = marco.current && marco.current.contentWindow;
    if (w) w.postMessage(JSON.stringify({ event: 'listening', id: 'rls', channel: 'widget' }), ORIGEN_YT);
  };
  // 🎬 un short NUESTRO (`HOY`): un <video> en el mismo lugar, con los mismos avisos (terminó, pausa, corre) y la misma medida
  const vidRef = useRef(null);
  const inicioSeg = useRef(0);
  const propio = !!(vid && HOY.has(vid));
  const src = vid && !propio ? ORIGEN_YT + '/embed/' + encodeURIComponent(vid) + '?enablejsapi=1&autoplay=1&playsinline=1&rel=0&modestbranding=1' +
    (inicioSeg.current && pos.current.vid === vid ? '&start=' + inicioSeg.current : '') +
    (nacioMudo ? '&mute=1' : '') + '&origin=' + encodeURIComponent(location.origin) : '';
  const corre = () => { setEst(1); const m = mira.current; if (!m.desde) { m.desde = Date.now(); visto3(); } cb.current.alCorrer(); };
  const para = (fin) => {
    setEst(fin ? 0 : 2);
    const m = mira.current;
    if (m.desde) { m.seg += (Date.now() - m.desde) / 1000; m.desde = 0; }
    if (fin) { m.fin = true; marcarVisto(m.vid); cb.current.alTerminar(); } else { clearTimeout(reloj3.current); cb.current.alPausar(); }
  };
  return {
    activo: !!vid, mudo, est, t, dur, vol,
    marco: !vid ? null : propio
      ? <video ref={vidRef} key={vid} className="rls-yt rls-propio" src={HOY.get(vid).mp4} poster={HOY.get(vid).portada || undefined}
          autoPlay playsInline muted={mudo} onPlay={corre} onPause={(e) => { if (!e.currentTarget.ended) para(false); }}
          onEnded={() => para(true)} onTimeUpdate={(e) => setT(Math.floor(e.currentTarget.currentTime * 4) / 4)}
          onDurationChange={(e) => { const d = e.currentTarget.duration; if (d > 0 && Number.isFinite(d)) setDur(d); }}
          onVolumeChange={(e) => { setVol(Math.round(e.currentTarget.volume * 100)); setMudo(e.currentTarget.muted); }} />
      : <iframe ref={marco} className="rls-yt" src={src} title="Reproductor de YouTube" onLoad={alCargar}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />,
    // la primera vez crea el reproductor (`solo`: sin que nadie tocara nada, así que mudo); después se le cambia el video
    poner: (v, solo = false) => {
      cerrarMira();
      mira.current = { vid: v, desde: 0, seg: 0, fin: false };
      setT(0); setDur(0); setEst(-1);
      if (!vid && solo) { setNacioMudo(true); setMudo(true); }
      if (HOY.has(v)) { setVid(v); return; }
      // ⏯️ un largo que dejaste a la mitad sigue desde ahí
      const desde = posDe(v);
      pos.current = { vid: v, t: desde, dur: 0 };
      if (desde && vid && !propio) { manda('loadVideoById', [v, desde]); return; }
      if (desde) inicioSeg.current = desde;
      // de uno nuestro (o de nada) a uno de YouTube: el iframe nace de nuevo y hay que esperar su «listo»
      if (!vid || propio) { listo.current = false; cola.current = []; setVid(v); return; }
      manda('loadVideoById', [v]);
    },
    play: () => (propio ? vidRef.current && vidRef.current.play().catch(() => {}) : manda('playVideo')),
    pausa: () => (propio ? vidRef.current && vidRef.current.pause() : manda('pauseVideo')),
    sonido: (on) => { if (propio) { if (vidRef.current) vidRef.current.muted = !on; } else manda(on ? 'unMute' : 'mute'); setMudo(!on); },
    // ⏯️ lo de los controles: alternar, ir a un segundo y el volumen (0–100; subirlo desde 0 también saca el mudo)
    alternar: () => {
      if (propio) { const v = vidRef.current; if (v) { if (v.paused || v.ended) v.play().catch(() => {}); else v.pause(); } return; }
      manda(est === 1 || est === 3 ? 'pauseVideo' : 'playVideo');
    },
    buscar: (seg) => {
      const x = Math.max(0, dur ? Math.min(dur - 0.25, seg) : seg);
      setT(x);
      if (propio) { if (vidRef.current) vidRef.current.currentTime = x; } else manda('seekTo', [x, true]);
    },
    volumen: (n) => {
      const x = Math.max(0, Math.min(100, Math.round(n)));
      setVol(x);
      if (propio) { const v = vidRef.current; if (v) { v.volume = x / 100; v.muted = x === 0; } } else { manda('setVolume', [x]); manda(x === 0 ? 'mute' : 'unMute'); }
      setMudo(x === 0);
    },
  };
}

/** «1:05», también con 0 (la barra de los controles sí dice «0:00») */
const enReloj = (x) => { const v = Math.max(0, Math.floor(x || 0)); return Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0'); };

/**
 * ⏯️ LA BARRA DE CONTROLES, COMO LA DE YOUTUBE (01/12/2026, Trelok: «bajar volumen de ahí mismo, parar el video, etc. No lo
 * tiene»). Pausa y sigue, la línea del tiempo para ir a cualquier segundo, y el sonido con su volumen.
 * 🔑 VA DEBAJO DEL VIDEO, NUNCA ENCIMA: la regla de arriba (nada nuestro delante del reproductor de YouTube). El video se
 * achica lo que mide la barra (`PC_CTL`, `CEL.ctl`), así que no tapa nada y siempre está a la vista; tocar el video sigue
 * pausándolo, lo hace YouTube. Habla con el reproductor igual que el resto (`seekTo`, `setVolume`, `playVideo` por postMessage),
 * sin el script de la API.
 * ⌨️ Con `teclas`: barra espaciadora o K (pausa y sigue), ← → (5 segundos), M (sonido). No mientras escribes, y la barra
 * espaciadora no sobre un botón (ya lo aprieta el navegador).
 */
function Controles({ yt, alPlay, clase = '', style, teclas = false }) {
  const [arrastra, setArrastra] = useState(null);
  const corre = yt.est === 1 || yt.est === 3;
  const alternar = () => { if (!corre && alPlay) alPlay(); else yt.alternar(); };
  const ref = useRef({ yt, alternar });
  ref.current = { yt, alternar };
  useEffect(() => {
    if (!teclas) return undefined;
    const k = (e) => {
      const el = e.composedPath ? e.composedPath()[0] : e.target;
      const tag = (el && el.tagName) || '';
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || (el && el.isContentEditable) || e.ctrlKey || e.metaKey || e.altKey) return;
      const { yt: Y, alternar: alt } = ref.current;
      if (!Y.activo) return;
      if (e.key === 'k' || e.key === 'K' || (e.key === ' ' && tag !== 'BUTTON' && tag !== 'A')) { e.preventDefault(); alt(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); Y.buscar(Y.t - 5); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); Y.buscar(Y.t + 5); }
      else if (e.key === 'm' || e.key === 'M') Y.sonido(Y.mudo);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [teclas]);
  if (!yt.activo) return null;
  const dur = yt.dur || 0;
  const t = Math.min(arrastra != null ? arrastra : yt.t, dur || Infinity);
  const soltar = () => { if (arrastra != null) { yt.buscar(arrastra); setArrastra(null); } };
  const vol = yt.mudo ? 0 : yt.vol;
  return (
    <div className={'rls-ctl ' + clase} style={style} role="group" aria-label="Controles del video">
      <button type="button" className="rls-ctl-b" aria-label={corre ? 'Pausar (barra espaciadora)' : 'Reproducir (barra espaciadora)'} onClick={alternar}>
        <Ico n={corre ? 'pausa' : 'play'} t={18} /></button>
      <input type="range" className="rls-ctl-t" min="0" max={dur || 1} step="0.25" value={dur ? t : 0} disabled={!dur}
        aria-label="Ir a un momento del video" aria-valuetext={enReloj(t) + ' de ' + enReloj(dur)}
        onChange={(e) => setArrastra(Number(e.target.value))} onPointerUp={soltar} onKeyUp={soltar} onBlur={soltar} onTouchEnd={soltar} />
      <span className="rls-ctl-h" aria-hidden="true">{enReloj(t)}<i> / {enReloj(dur)}</i></span>
      <button type="button" className="rls-ctl-b" aria-label={yt.mudo ? 'Activar el sonido (tecla M)' : 'Silenciar (tecla M)'} onClick={() => yt.sonido(yt.mudo)}>
        <Ico n={yt.mudo ? 'mudo' : 'sonido'} t={18} /></button>
      <input type="range" className="rls-ctl-v" min="0" max="100" step="5" value={vol} aria-label="Volumen" aria-valuetext={vol + ' %'}
        onChange={(e) => yt.volumen(Number(e.target.value))} />
    </div>
  );
}

// ── el estado del feed, para los dos ──
let pedidoL = null;
const bajarLiga = () => (pedidoL = pedidoL || fetch('/liga_shorts.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null));
let pedidoN = null;
const bajarNotas = () => (pedidoN = pedidoN || fetch('/api/avisos/reels-stats').then((r) => (r.ok ? r.json() : null)).then((j) => (j && j.v) || null).catch(() => null));

/** «6:44» */
// sin duración (una batalla entera del Ranking global abierta por link) no dice nada: «0:00» sería mentira
export const mmss = (s) => (s ? Math.floor(s / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0') : '');
/** el título de un video sin el evento: «CABRERA vs RC - Octavos | Red Bull Batalla México 2026» → «CABRERA vs RC» y «Octavos».
 *  Lo que dice el título y no las claves atadas: «RC» tiene dos letras y no se ata a nadie, pero el video es contra él */
export function corto(t) {
  const pz = String(t || '').split(/\s+[-–|:]\s+|\s*\|\s*|:\s+/).map((x) => x.trim()).filter(Boolean);
  return { t: pz[0] || '', r: pz[1] && pz[1].length < 28 && pz[1] !== pz[0] ? pz[1] : '' };
}

/**
 * 🎞️ EL ORDEN DE LOS VIDEOS HORIZONTALES: primero los de la gente que sigues, después todos, y nunca dos seguidos del mismo
 * canal (vienen del más nuevo al más viejo, y en la primera lectura los 18 de Red Bull iban juntos). Se calcula UNA vez por
 * lista y por a quién sigues: la columna no se reacomoda mientras miras (la crítica de la maqueta: en la B la grilla se
 * reordenaba bajo el cursor)
 */
export function ordenarClips(xs, loSigo) {
  const mio = xs.filter((c) => c.gente.some(loSigo));
  const ya = new Set(mio.map((c) => c.vid));
  const resto = xs.filter((c) => !ya.has(c.vid));
  const canales = new Map();
  for (const c of resto) { if (!canales.has(c.canal)) canales.set(c.canal, []); canales.get(c.canal).push(c); }
  const vueltas = [];
  const colas = [...canales.values()];
  while (colas.some((q) => q.length)) for (const q of colas) if (q.length) vueltas.push(q.shift());
  return mio.concat(vueltas);
}

function useFeed(liga, inicio) {
  const [D, mal, reintentar] = useGlobal();
  const [L, setL] = useState(null);
  const [notas, setNotas] = useState(null);
  const [listoL, setListoL] = useState(false);
  const [H, setH] = useState(null);
  const [C, setC] = useState(null);
  const [A, setA] = useState([]);
  useEffect(() => {
    let vivo = true;
    // se espera también a los de hoy (dos archivos chicos de R2): si llegaran después, el feed se reordenaría
    // 🔗 y un link a un short de la Liga que ya pasó su día (`/freestyle-rap/reels/ul-…`, 25/11/2026): sale del archivo de 30
    // días (`archivo_ul.js`), así el link sigue andando después de que deja el feed
    // 🗂️ y el archivo se baja SIEMPRE (02/12/2026, «¿Qué quieres ver?»): de ahí salen «Lo último» y «Mejores rimas», los
    // shorts de los eventos de la Liga de los últimos 30 días. Es un json chico de R2, uno por visita
    Promise.all([bajarLiga(), bajarHoy(), bajarArchivo()]).then(([d, h, a]) => {
      if (!vivo) return;
      const hs = h || [];
      setA(Array.isArray(a) ? a : []);
      const ya = !/^ul-/.test(inicio) || hs.some(({ ev, xs }) => (xs || []).some((x, j) => 'ul-' + normN(ev).slice(0, 40) + '-' + (j + 1) === inicio));
      const x = ya ? null : (a || []).find((y) => 'ul-' + normN(y.ev).slice(0, 40) + '-' + y.k === inicio);
      if (x) {
        const xs = Array(Math.max(0, x.k - 1)).fill(null);
        xs.push({ url: x.url, portada: x.portada, vence: x.hasta, nombres: x.nombres, ronda: x.ronda, evento: x.evento, sv: x.sv, porque: [] });
        hs.push({ ev: x.ev, xs, arch: true });
      }
      setL(d); setH(hs); setListoL(true);
    });
    bajarNotas().then((n) => { if (vivo) setNotas(n); });
    bajarClips().then((c) => { if (vivo) setC(c); });
    return () => { vivo = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const X = useMemo(() => (D ? preparar(D, liga) : null), [D, liga]);
  // se espera a la Liga (es un archivo chico): si llegara después, el feed se reordenaría mientras lo miras
  const todos = useMemo(() => (X && listoL ? [...armarHoy(H || [], L), ...armar(X, D, L)] : []), [X, D, L, H, listoL]);
  // 🎤 LAS MEJORES RIMAS DE LA LIGA (02/12/2026): los de hoy y los del archivo (30 días), una vez cada uno, del evento más
  // nuevo al más viejo. Van aparte de `todos`: sumarlos ahí cambiaba el orden de «Para ti», que nadie pidió
  const rimas = useMemo(() => {
    if (!listoL) return [];
    const porEv = new Map();
    for (const y of A) {
      if (!y || !y.ev || !(y.k > 0)) continue;
      const xs = porEv.get(y.ev) || [];
      xs[y.k - 1] = { url: y.url, portada: y.portada, vence: y.hasta, nombres: y.nombres, ronda: y.ronda, evento: y.evento, sv: y.sv, porque: [], dia: y.dia };
      porEv.set(y.ev, xs);
    }
    const arch = [...porEv].map(([ev, xs]) => ({ ev, xs: Array.from(xs, (y) => y || null), arch: true }));
    const ya = new Set();
    const out = [];
    for (const r of [...armarHoy(H || [], L), ...armarHoy(arch, L)]) if (!ya.has(r.vid)) { ya.add(r.vid); out.push(r); }
    return out.sort((a, b) => (b.hoy ? 1 : 0) - (a.hoy ? 1 : 0) || String(b.dia || '').localeCompare(String(a.dia || '')));
  }, [A, H, L, listoL]);
  // 🏟️ DE QUÉ SERVIDOR ES CADA VIDEO: el de su evento (los de la Liga) o el del canal que lo subió (los canales de los
  // socios, de /liga_shorts.json). La persona NO: un video de Red Bull Chile de alguien de FRZ no es un video de FRZ
  const canalSv = useMemo(() => {
    const m = new Map();
    if (L) {
      const csl = L.cs || [];
      for (const s of Array.isArray(L.s) ? L.s : []) if (s && s[2] && csl[s[1]]) m.set(csl[s[1]], s[2]);
      for (const [k, n] of Object.entries(L.svn || {})) if (n && !m.has(n)) m.set(n, k);
    }
    return m;
  }, [L]);
  const svDe = (x) => (x.propio ? x.sv || '' : canalSv.get(x.canal) || '');
  const [sv, setSv] = useState('');
  // ⭐ a quién sigues: los de la Liga (`lg:sigo`, el de siempre) y los del global (en este navegador)
  const [sigo, setSigo] = useState(() => aQuienSigo());
  useEffect(() => {
    const f = () => setSigo(aQuienSigo());
    migrarReels();
    window.addEventListener('lg:sigo', f);
    return () => window.removeEventListener('lg:sigo', f);
  }, []);
  const loSigo = (g) => { const k = claveDe(g); return !!k && sigo.includes(k); };
  const seguir = (g) => {
    if (!sigueble(g)) return;
    const k = claveDe(g);
    if (k && typeof window.alternarSigo === 'function') { window.alternarSigo(k); setTimeout(() => setSigo(aQuienSigo()), 50); }
  };
  const [filtro, setFiltro] = useState('todo');
  // 👤 SÓLO ESA PERSONA (25/11/2026, Dlx: «sí, hazlo todo», a «tocar una cara abre una lista de esa persona»): tocar una cara de
  // «Tu gente» deja el feed con sus shorts y la lista con sus videos (cortos y largos), los que no viste primero.
  // Otra vez, o «Ver todos», vuelve a todo
  const [persona, setPersona] = useState(null);
  // 🔎 el short que pidió el buscador (25/11/2026): va primero en la lista, como uno que llega por link (`inicio`), aunque
  // ya lo hayas visto o el filtro de ahora no lo tenga
  const [traer, setTraer] = useState('');
  const [menos, setMenos] = useState(() => ls.json(L_MENOS, []));
  const [guardo, setGuardo] = useState(() => ls.json(L_GUARDO, []));
  const [fuego, setFuego] = useState(() => ls.json(L_FUEGO, []));
  // los vistos se leen una vez: si no, el feed se reordenaría mientras lo miras. Lo que veas ahora sale la próxima vez que
  // entres; mientras tanto, la lista lo marca «Visto» (`vistosAhora`)
  const vistos0 = useRef(ls.json(L_VISTOS, []));
  const [vistosAhora, setVistosAhora] = useState([]);
  useEffect(() => {
    const f = (e) => setVistosAhora((xs) => (xs.includes(e.detail) ? xs : xs.concat(e.detail)));
    window.addEventListener('lg:reels-visto', f);
    return () => window.removeEventListener('lg:reels-visto', f);
  }, []);
  const yaVisto = (vid) => vistos0.current.includes(vid) || vistosAhora.includes(vid);
  // 📱 lo visto en tus otros dispositivos (`lg:ui`, sync_cuenta.js): llega unos segundos después de abrir. Si todavía no
  // pasaste del primero (ni pusiste un video), se vuelve a leer y el feed se arma sin lo que viste allá; si ya empezaste,
  // vale desde la próxima vez (no se reordena lo que estás mirando)
  const [vistosVer, setVistosVer] = useState(0);
  const quieto = useRef(true);
  useEffect(() => {
    const f = () => {
      if (!quieto.current) return;
      const xs = ls.json(L_VISTOS, []);
      if (xs.length === vistos0.current.length && xs.every((v, j) => v === vistos0.current[j])) return;
      vistos0.current = xs;
      setVistosVer((n) => n + 1);
    };
    window.addEventListener('lg:ui', f);
    return () => window.removeEventListener('lg:ui', f);
  }, []);
  const claveG = filtro === 'guardados' ? guardo.join(',') : filtro === 'siguiendo' ? sigo.join(',') : '';
  const lista = useMemo(() => {
    const base0 = filtro === 'pro' ? todos.filter((r) => !dePlaza(r)) : filtro === 'plaza' ? todos.filter((r) => dePlaza(r) && !deLaLiga(r))
      : filtro === 'liga' ? todos.filter(deLaLiga)
      : filtro === 'siguiendo' ? todos.filter((r) => r.gente.some(loSigo))
      : filtro === 'guardados' ? todos.filter((r) => guardo.includes(r.vid))
      : filtro === 'rimas' ? rimas
      // con un servidor elegido, «Para ti» suma sus rimas: son de ese servidor y si no, quedaban afuera
      : sv ? todos.concat(rimas.filter((r) => !todos.some((t) => t.vid === r.vid))) : todos;
    const base = sv ? base0.filter((r) => svDe(r) === sv) : base0;
    // 👤 sólo esa persona: todos sus shorts (los vistos al final, por `ordenar`). Sin shorts suyos, el feed queda como está
    if (persona) {
      const suyos = todos.filter((r) => r.gente.some((g) => idDe(g) === persona.id));
      if (suyos.length) return ordenar(suyos, vistos0.current, menos, notas);
    }
    // 👁️ lo visto no vuelve a salir (salvo que lo pidas por link, en Guardados o en «Vistos», del más reciente al más viejo)
    const v0 = new Set(vistos0.current);
    if (filtro === 'vistos') {
      const pos = new Map(vistos0.current.map((v, j) => [v, j]));
      const xs = todos.filter((r) => v0.has(r.vid)).sort((a, b) => pos.get(b.vid) - pos.get(a.vid));
      const j = inicio ? xs.findIndex((r) => r.vid === inicio) : -1;
      if (j > 0) xs.unshift(xs.splice(j, 1)[0]);
      return xs;
    }
    const primero = traer || inicio;
    const sinVer = filtro === 'guardados' ? base : base.filter((r) => !v0.has(r.vid) || r.vid === primero);
    // «Lo último» / «Mejores rimas»: en el orden de los días, no en el de «Para ti»
    const o = filtro === 'rimas' ? sinVer.slice() : ordenar(sinVer, vistos0.current, menos, notas);
    // 🎬 los de la Liga de HOY, primero en «Para ti» y en «La Liga» (los no vistos; los vistos quedan donde caen)
    if (filtro === 'todo' || filtro === 'liga') {
      const vistosH = new Set(vistos0.current);
      const hoy = o.filter((r) => r.hoy && !vistosH.has(r.vid));
      if (hoy.length) { const resto = o.filter((r) => !hoy.includes(r)); o.length = 0; o.push(...hoy, ...resto); }
    }
    // un link a un reel (`#/reels/<id>`) empieza por ese
    const j = primero ? o.findIndex((r) => r.vid === primero) : -1;
    if (j > 0) o.unshift(o.splice(j, 1)[0]);
    return o;
    // `menos` cambia el orden sólo al cambiar de filtro: marcar «no me interesa» no te mueve el reel que estás viendo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todos, filtro, inicio, claveG, notas ? 1 : 0, vistosVer, persona, traer, sv, rimas]);
  const [i, setI] = useState(0);
  const [cargados, setCargados] = useState(VER);
  const [fin, setFin] = useState(false);
  // 👤 a quién se pidió desde la columna de la izquierda cuando el filtro de ahora no lo tenía (ver `irA`)
  const pend = useRef(null);
  useEffect(() => {
    const id = pend.current;
    pend.current = null;
    const j = id ? lista.findIndex((r) => r.gente.some((g) => idDe(g) === id)) : -1;
    setI(Math.max(0, j)); setFin(false); setCargados(VER);
  }, [filtro, persona, sv]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (i >= cargados - 2 && cargados < lista.length) setCargados((c) => Math.min(lista.length, c + MAS));
  }, [i, cargados, lista.length]);
  const cur = lista[Math.min(i, Math.max(0, lista.length - 1))] || null;
  // 🖼️ las miniaturas de los que siguen (hasta 5 adelante), bajadas antes de llegar: pasar de reel no espera la imagen
  useEffect(() => {
    for (const r of lista.slice(i, i + VER)) {
      const h = HOY.get(r.vid);
      if (h && !h.portada) continue;
      const im = new Image();
      im.decoding = 'async';
      im.src = h ? h.portada : 'https://i.ytimg.com/vi/' + r.vid + '/oar2.jpg';
    }
  }, [lista, i]);
  // ↕ hacia dónde se pasó (1 = el siguiente, −1 = el anterior): las animaciones entran desde ese lado (8.16)
  const [dir, setDir] = useState(1);
  // 🎞️ EL VIDEO HORIZONTAL QUE CORRE (25/11/2026, Dlx eligió la A: «La cartelera»). Corre EN EL CENTRO, en el mismo
  // reproductor: mientras hay uno, el centro va en 16:9; ↓, ↑ o que termine lo sueltan y vuelve el vertical (↓ y el final,
  // con el short siguiente; ↑, con el que estabas viendo)
  const sigoClave = sigo.join(',');
  const todosClips = useMemo(() => {
    if (!X || !C || !Array.isArray(C.c)) return [];
    const cs = C.cs || [];
    const xs = C.c.map(([vid, ci, ks, t, seg]) => ({ vid, canal: cs[ci] || '', t: t || '', seg: seg || 0, clip: true,
      ks: ks || [], gente: (ks || []).map((k) => X.porK.get(k)).filter(Boolean) })).filter((c) => c.gente.length);
    return ordenarClips(xs, loSigo);
  }, [X, C, sigoClave]); // eslint-disable-line react-hooks/exhaustive-deps
  // ⏱️ «CORTOS | LARGOS» (Dlx, 25/11/2026, a la 8.21: «déjame cambiar entre videos cortos y videos largos»): hasta `corte`
  // segundos (5 min) son cortos; los largos llegan hasta una hora (casi todos, batallas enteras de ~10 min)
  const corte = (C && C.corte) || 300;
  // 👁️ y «Vistos»: los que ya viste (cortos y largos), del más reciente al más viejo; en las otras dos no salen
  const [modoClips, setModoClips] = useState('cortos');
  const largos = modoClips === 'largos';
  const clips = useMemo(() => {
    if (persona) {
      const v0 = new Set(vistos0.current);
      const suyos = todosClips.filter((c) => c.gente.some((g) => idDe(g) === persona.id));
      return suyos.filter((c) => !v0.has(c.vid)).concat(suyos.filter((c) => v0.has(c.vid)));
    }
    const delSv = sv ? todosClips.filter((c) => svDe(c) === sv) : todosClips;
    if (modoClips === 'vistos') {
      const pos = new Map(vistos0.current.map((v, j) => [v, j]));
      return delSv.filter((c) => pos.has(c.vid)).sort((a, b) => pos.get(b.vid) - pos.get(a.vid));
    }
    const v0 = new Set(vistos0.current);
    return delSv.filter((c) => (c.seg > corte) === largos && !v0.has(c.vid));
  }, [todosClips, modoClips, corte, vistosVer, persona, sv]); // eslint-disable-line react-hooks/exhaustive-deps
  const hayLargos = todosClips.some((c) => c.seg > corte);
  const hayVistosC = todosClips.some((c) => vistos0.current.includes(c.vid));
  const [clip, setClip] = useState(null);
  // 🔗 UN LINK A UN VIDEO QUE NO ES UN SHORT (`#/reels/<id>`, el buscador de arriba lleva así): si no está entre los shorts, se
  // busca entre los videos de los canales y, si no, entre las batallas enteras del Ranking global (`g.v`), y corre en el centro
  const abierto = useRef('');
  useEffect(() => {
    if (!inicio || abierto.current === inicio || !X || !C || !listoL) return;
    abierto.current = inicio;
    if (todos.some((r) => r.vid === inicio)) { setClip(null); return; }
    let c = todosClips.find((x) => x.vid === inicio);
    if (!c) {
      for (const g of X.G) {
        const v = (g.v || []).find((x) => x[0] === inicio);
        if (v) {
          const ev = (D && D.ev && D.ev[v[1]]) || [];
          c = { vid: v[0], canal: limpio2(ev[1] || ''), t: nombre(g) + ' vs ' + String(v[2] || '').toUpperCase(), seg: 0, clip: true, ks: [g.k], gente: [g] };
          break;
        }
      }
    }
    if (c) { if (c.seg && modoClips !== 'vistos') setModoClips(c.seg > corte ? 'largos' : 'cortos'); setClip(c); }
  }, [inicio, X, C, listoL, todos, todosClips]); // eslint-disable-line react-hooks/exhaustive-deps
  // 🔎 lo que pidió el buscador: si está en la lista de ahora, salta ahí; si no, lo trae primero (en «Para ti», sin persona)
  useEffect(() => { if (traer) { setI(0); setFin(false); } }, [traer]);
  const irVid = (vid) => {
    const j = lista.findIndex((r) => r.vid === vid);
    if (j >= 0) { ir(j); return; }
    setClip(null); setPersona(null);
    if (filtro !== 'todo' && filtro !== 'guardados') setFiltro('todo');
    setTraer(vid);
  };
  const ir = (j) => { quieto.current = false; const k = Math.max(0, Math.min(lista.length - 1, j)); setClip(null); setDir(k >= i ? 1 : -1); setFin(false); setI(k); };
  const siguiente = () => { setClip(null); if (i + 1 >= lista.length) setFin(true); else ir(i + 1); };
  // 👤 su próximo reel (el de la columna de la izquierda en la compu, como los canales de Twitch): el siguiente en la lista
  // de ahora; si ya pasaron todos, el primero; si este filtro no lo tiene, «Para ti», que tiene a todos
  const irA = (g) => {
    const id = idDe(g);
    const tiene = (r) => r.gente.some((x) => idDe(x) === id);
    let j = lista.findIndex((r, k) => k > i && tiene(r));
    if (j < 0) j = lista.findIndex(tiene);
    if (j >= 0) { ir(j); return; }
    if (filtro === 'todo') return;
    pend.current = id;
    setFiltro('todo');
  };
  // 🧭 «¿QUÉ QUIERES VER?» (02/12/2026, Dlx: «categorizar mucho más… por servidor, por tipo, por jugador, lo último»).
  // Cuántos hay de cada cosa (lo que no tiene nada no se ofrece) y qué hace elegir cada una
  const cuentas = useMemo(() => {
    const porSv = {};
    const suma = (x) => { const s = svDe(x); if (s) porSv[s] = (porSv[s] || 0) + 1; };
    const ya = new Set();
    for (const r of todos.concat(rimas)) if (!ya.has(r.vid)) { ya.add(r.vid); suma(r); }
    todosClips.forEach(suma);
    return {
      shorts: todos.length, rimas: rimas.length,
      cortos: todosClips.filter((c) => c.seg <= corte).length, largos: todosClips.filter((c) => c.seg > corte).length,
      liga: todos.filter(deLaLiga).length, pro: todos.filter((r) => !dePlaza(r)).length, plaza: todos.filter((r) => dePlaza(r) && !deLaLiga(r)).length,
      svs: Object.keys(porSv).sort((a, b) => porSv[b] - porSv[a]).map((s) => [s, porSv[s]]),
    };
  }, [todos, rimas, todosClips, corte, canalSv]); // eslint-disable-line react-hooks/exhaustive-deps
  const elegir = {
    // un filtro del feed: sin servidor, sin persona y en vertical
    filtro: (k) => { quieto.current = false; setClip(null); setPersona(null); setSv(''); setFiltro(k); },
    // un servidor: sus shorts (y sus rimas) en el feed y sus videos en la lista. Otra vez, lo saca
    sv: (s) => {
      quieto.current = false; setClip(null); setPersona(null); setSv((x) => (x === s ? '' : s));
      if (filtro !== 'todo' && filtro !== 'rimas') setFiltro('todo');
      // si ese servidor no tiene videos cortos, la lista abre en los largos (si no, quedaba vacía y sin el botón para cambiar)
      const suyos = todosClips.filter((c) => svDe(c) === s);
      if (suyos.length && !suyos.some((c) => c.seg <= corte)) setModoClips('largos');
      else if (suyos.length && modoClips === 'largos' && !suyos.some((c) => c.seg > corte)) setModoClips('cortos');
    },
    // un tipo: los shorts, las rimas, o el primer video de esa duración (corre en el centro, como al tocarlo en la lista)
    tipo: (t) => {
      quieto.current = false;
      setPersona(null);
      if (t === 'shorts') { setClip(null); if (filtro === 'rimas') setFiltro('todo'); return; }
      if (t === 'rimas') { setClip(null); setFiltro('rimas'); return; }
      setModoClips(t);
      const v0 = new Set(vistos0.current);
      const xs = todosClips.filter((c) => (c.seg > corte) === (t === 'largos') && (!sv || svDe(c) === sv));
      const c = xs.find((y) => !v0.has(y.vid)) || xs[0];
      if (c) { setFin(false); setDir(1); setClip(c); }
    },
  };
  const conmuta = (xs, set, k, v) => { const nx = xs.includes(v) ? xs.filter((x) => x !== v) : [...xs, v]; set(nx); ls.set(k, nx); return nx; };
  const hayLiga = todos.some(deLaLiga);
  const filtros = FILTROS.filter(([k]) => (k !== 'liga' || hayLiga) && (k !== 'guardados' || guardo.length || filtro === 'guardados')
    && (k !== 'vistos' || vistos0.current.length || filtro === 'vistos'));
  return {
    D, X: X && listoL ? X : null, mal, reintentar, lista, i, cur, fin, cargados, filtro, setFiltro, ir, siguiente, temp: String((liga && liga.temp) || '').toUpperCase(),
    liga, filtros, loSigo, seguir, todos, irA, dir,
    // 🎞️ los horizontales: la lista, el que corre (`clip`) y lo que se ve ahora (`ahora`: el horizontal o el short)
    clips, clip, ahora: clip || cur, modoClips, setModoClips, hayLargos, hayVistosC, yaVisto, todosClips, irVid,
    sv, cuentas, elegir, corte,
    persona, verPersona: (g) => { quieto.current = false; setClip(null); setPersona((p) => (p && p.id === idDe(g) ? null : { id: idDe(g), n: nombre(g) })); },
    todaLaGente: () => setPersona(null),
    verClip: (c) => { quieto.current = false; setFin(false); setDir(1); setClip(c); },
    soltarClip: () => setClip(null),
    anterior: () => (clip ? setClip(null) : fin ? setFin(false) : ir(i - 1)),
    deNuevo: () => ir(0),
    guardado: !!(cur && !clip && guardo.includes(cur.vid)), hayGuardados: guardo.length > 0,
    guardar: () => cur && !clip && conmuta(guardo, setGuardo, L_GUARDO, cur.vid).includes(cur.vid),
    ardido: !!((clip || cur) && fuego.includes((clip || cur).vid)),
    darFuego: () => (clip || cur) && conmuta(fuego, setFuego, L_FUEGO, (clip || cur).vid),
    menos: (canal) => { const nx = [...menos.filter((x) => x !== canal), canal]; setMenos(nx); ls.set(L_MENOS, nx); },
    nomenos: (canal) => { const nx = menos.filter((x) => x !== canal); setMenos(nx); ls.set(L_MENOS, nx); },
  };
}

/** la batalla entera de este short, si alguno de los dos la tiene en sus videos (`g.v`: [id, ev, rival, ganó, vertical]) */
function batallaDe(r) {
  if (!r || r.gente.length < 2) return null;
  const [a, b] = r.gente;
  const nb = limpio2(b.n).toLowerCase();
  const v = (a.v || []).find((x) => !x[4] && limpio2(x[2]).toLowerCase() === nb);
  return v ? v[0] : null;
}

/** el voto de una batalla: quién ganó. Hace falta entrar con Discord (uno por cuenta). El resultado se ve recién con 20
 *  votos (Dlx, en las maquetas: «el resultado se muestra cuando haya 20 votos»), y nunca quién votó */
function Voto({ r, clase = '' }) {
  const [V, setV] = useState(null);
  const [mio, setMio] = useState('');
  const [msg, setMsg] = useState('');
  const vid = r.vid;
  useEffect(() => {
    let vivo = true;
    setV(null); setMio(''); setMsg('');
    fetch('/api/avisos/reels-votos?v=' + encodeURIComponent(vid)).then((x) => (x.ok ? x.json() : null)).then((j) => { if (vivo && j) setV(j); }).catch(() => {});
    return () => { vivo = false; };
  }, [vid]);
  const votar = async (k) => {
    if (typeof window.conCuenta !== 'function') return;
    setMsg('');
    const j = await window.conCuenta('/api/avisos/reels-voto', { v: vid, k: mio === k ? '' : k });
    if (!j) return;
    if (j.status === 401) { setMsg('cuenta'); return; }
    if (!j.ok) { setMsg('mal'); return; }
    setMio(j.mio || '');
    setV({ n: j.n, r: j.r });
  };
  const n = (V && V.n) || 0;
  const res = V && V.r;
  return (
    <div className={'rls-voto ' + clase}>
      <b className="rls-voto-t">¿Quién ganó?</b>
      <div className="rls-voto-bs">
        {r.gente.slice(0, 2).map((g) => {
          const pct = res && n ? Math.round(((res[g.k] || 0) * 100) / n) : null;
          return (
            <button key={g.k} type="button" aria-pressed={mio === g.k} className={mio === g.k ? 'on' : ''} onClick={() => votar(g.k)}>
              <span>{nombre(g)}</span>{pct != null ? <em>{pct} %</em> : null}
              {pct != null ? <i style={{ width: pct + '%' }} aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
      <small>{msg === 'cuenta' ? <>Para votar, <a href="#/cuenta">entra con Discord</a>.</> : msg === 'mal' ? 'No pude guardar tu voto. Prueba de nuevo.'
        : res ? n + ' votos' : n >= 1 ? 'El resultado se ve con 20 votos: van ' + n + '.' : 'El resultado se ve con 20 votos.'}</small>
    </div>
  );
}

// lo que dice cada filtro cuando no tiene nada
const VACIO = { siguiendo: 'Todavía no sigues a nadie con videos', guardados: 'Todavía no guardaste ningún video', liga: 'Todavía no hay videos de la Liga',
  todo: 'Ya viste todos los videos', vistos: 'Todavía no viste ningún video', rimas: 'Ya viste lo último de la Liga' };
const VACIO_P = {
  todo: 'Llegan más cada lunes. Los que viste están en «Vistos».',
  vistos: 'Un video pasa a «Vistos» cuando lo miras 3 segundos.',
  siguiendo: 'Toca la cara de alguien en un video y «Seguir»: sus videos salen acá.',
  guardados: 'Toca el marcador en un video y lo encuentras acá.',
  liga: 'Salen de los canales de YouTube de los servidores socios.',
  rimas: 'Las mejores rimas salen después de cada evento grabado de la Liga.',
};
const FILTROS = [['todo', 'Para ti'], ['siguiendo', 'Siguiendo'], ['liga', 'La Liga'], ['pro', 'Pros'], ['plaza', 'Under'], ['guardados', 'Guardados'], ['vistos', 'Vistos']];

/** 🧭 lo que se está viendo, en palabras: «Para ti», «Batallas enteras · FRZ», «Sólo Mecha» */
function etiquetaDe(F) {
  const t = F.persona ? 'Sólo ' + F.persona.n : F.clip ? (F.clip.seg > F.corte ? 'Batallas enteras' : 'Clips')
    : F.filtro === 'rimas' ? 'Lo último' : (FILTROS.find((f) => f[0] === F.filtro) || FILTROS[0])[1];
  return t + (F.sv && !F.persona ? ' · ' + siglaDe(F.sv) : '');
}

/**
 * 🧭 «¿QUÉ QUIERES VER?» (02/12/2026, Dlx: «categoriza mucho más: por servidor, por tipo —batallas, mejores rimas, shorts—,
 * por jugador, lo último»). Todo sale de lo que la página ya baja: los shorts (del Ranking global y de los socios), las
 * rimas de los eventos de la Liga (hoy y el archivo de 30 días) y los videos horizontales con su duración. Cada grupo es una
 * pregunta y cada opción dice cuántos hay; lo que no tiene nada no se ofrece. En la compu se abre desde la franja de arriba;
 * en el celular, desde «Qué ver». Elegir algo cierra el panel y lo pone a correr
 */
function QueVer({ F, cerrar, caras = 9 }) {
  const C = F.cuentas;
  // las caras justas para una fila en la compu (9) o dos de cuatro en el celular (8): una sola abajo quedaba suelta
  const { rec } = useGente(F, 0, caras);
  const listo = (fn) => () => { fn(); if (cerrar) cerrar(); };
  const tipo = F.persona ? '' : F.clip ? (F.clip.seg > F.corte ? 'largos' : 'cortos') : F.filtro === 'rimas' ? 'rimas' : 'shorts';
  const op = (k, on, t, n, sub, fn, pre) => (
    <button key={k} type="button" className={'rls-qv-op' + (on ? ' on' : '')} aria-pressed={on} onClick={listo(fn)}>
      {pre || null}<span className="rls-qv-tx"><b>{t}</b>{sub ? <small>{sub}</small> : null}</span>{n ? <em>{n}</em> : null}
    </button>
  );
  const escenas = F.filtros.filter(([k]) => k === 'liga' || k === 'pro' || k === 'plaza');
  const feed = F.filtros.filter(([k]) => k !== 'liga' && k !== 'pro' && k !== 'plaza');
  const libre = !F.persona && !F.clip;
  const tipos = [['shorts', 'Shorts', 'En vertical, uno tras otro', C.shorts], ['rimas', 'Mejores rimas', 'De los eventos de la Liga', C.rimas],
    ['cortos', 'Clips', 'Videos de hasta 5 minutos', C.cortos], ['largos', 'Batallas enteras', 'De más de 5 minutos', C.largos]].filter((x) => x[3]);
  return (
    <div className="rls-qv">
      <section className="rls-qv-g">
        <h3>Para empezar</h3>
        <div className="rls-qv-ops">
          {/* «Lo último» es de toda la Liga: saca el servidor elegido (en «Por tipo», «Mejores rimas» lo deja) */}
          {C.rimas ? op('nuevo', libre && F.filtro === 'rimas' && !F.sv, 'Lo último', 0, 'Lo más nuevo de la Liga', () => F.elegir.filtro('rimas')) : null}
          {feed.map(([k, n]) => op(k, libre && F.filtro === k && !F.sv, n, 0, null, () => F.elegir.filtro(k)))}
        </div>
      </section>
      {tipos.length > 1 ? (
        <section className="rls-qv-g">
          <h3>Por tipo</h3>
          <div className="rls-qv-ops">{tipos.map(([k, n, sub, c]) => op('t' + k, tipo === k, n, c, sub, () => F.elegir.tipo(k)))}</div>
        </section>
      ) : null}
      {escenas.length > 1 ? (
        <section className="rls-qv-g">
          <h3>Por escena</h3>
          <div className="rls-qv-ops">{escenas.map(([k, n]) => op(k, libre && F.filtro === k, n, C[k], k === 'liga' ? 'La Liga y sus socios' : k === 'pro' ? 'FMS, Red Bull, World Cup' : 'Plazas y torneos', () => F.elegir.filtro(k)))}</div>
        </section>
      ) : null}
      {C.svs.length ? (
        <section className="rls-qv-g">
          <h3>Por servidor</h3>
          <div className="rls-qv-ops sv">
            {C.svs.map(([sv, n]) => op('s' + sv, F.sv === sv, siglaDe(sv), n, null, () => F.elegir.sv(sv),
              <img className="rls-qv-logo" alt="" src={F.liga && F.liga.logo ? F.liga.logo(sv) : ''} loading="lazy" />))}
          </div>
        </section>
      ) : null}
      {rec.length ? (
        <section className="rls-qv-g">
          <h3>Por rapero</h3>
          <div className="rls-qv-ops gente">
            {rec.map((x) => {
              const on = !!F.persona && F.persona.id === idDe(x.g);
              return (
                <button key={idDe(x.g)} type="button" className={'rls-qv-cara' + (on ? ' on' : '')} aria-pressed={on}
                  aria-label={'Sólo ' + nombre(x.g) + ', ' + x.n + (x.n === 1 ? ' video' : ' videos')} onClick={listo(() => F.verPersona(x.g))}>
                  <Cara liga={F.liga} g={x.g} cls="rls-cara" /><span>{nombre(x.g)}</span>
                </button>
              );
            })}
          </div>
          <p className="rls-qv-nota">¿Buscas a otro? Escribe su nombre en el buscador.</p>
        </section>
      ) : null}
    </div>
  );
}

async function compartir(r, setCopiado) {
  const url = linkDe(r.vid);
  try {
    if (navigator.share) { await navigator.share({ title: r.t || 'Videos', url }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); setCopiado(true); } catch (e) { /* sin portapapeles */ }
}

// ═══════════════════════════════ LA GEOMETRÍA Y EL MOVIMIENTO (8.16) ═══════════════════════════════
// Dlx, 25/11/2026: «la ventana del short lo más vertical y grande posible, en todos los dispositivos… que todo esté quieto en
// un solo lugar, y si puedes animaciones y simetría». Medido antes: el video ocupaba el 51–53 % del celular y el 43 % de la
// tablet, corrido a la izquierda (28 px de un lado y 56 del otro) y con la ficha lejos de sus bordes.

/** la compu: el aire arriba y abajo del escenario, el de los costados, y el alto mínimo del video (por debajo, se baja con
 *  la página) */
const PC_AIRE = 16;
const PC_LADO = 24;
const PC_MIN = 400;
/** ⏯️ el alto de la barra de controles debajo del video (ver `Controles`) */
const PC_CTL = 40;
/** las columnas de la grilla de la compu: las angostas (progreso y flechas), el hueco entre columnas y los anchos de afuera */
// ⚠️ `minLado` 300 y no 240: con 240 el panel no tenía lugar para las dos caras y los dos nombres (tablet acostada, 1024 px:
// «GAZIR» salía «G…» y el «Seguir» se montaba encima)
const PC_COL = { fina: 44, hueco: 16, minLado: 300, maxLado: 560, minPanel: 300, maxPanel: 460 };

/**
 * ⚖️ LAS COLUMNAS DE LA COMPU SALEN DEL ANCHO QUE HAY (8.17, Dlx: «en mi PC es grande y hay gran espacio vacío… en la
 * tableta la tabla de la izquierda desaparece cuando hay espacio»). Antes eran 320 px fijos y la gente se escondía por un
 * corte fijo (1240 px) aunque entrara. Ahora: si a los dos lados del video entran al menos `minLado`, va la gente y las dos de
 * afuera crecen parejas hasta `maxLado` (el video sigue exactamente en el medio); si no, progreso · video · flechas · panel,
 * con el panel llenando lo que queda. Si ni el panel mínimo entra, el video se achica para que entre (nunca se sale de lado).
 * `ancho` en px de adentro del zoom de la página
 */
export function columnas(ancho, alto) {
  const C = PC_COL;
  const vw = (a) => Math.round(((a - PC_CTL - 4) * 9) / 16) + 4;
  const lado = Math.floor((ancho - (2 * C.fina + vw(alto) + 4 * C.hueco)) / 2);
  if (lado >= C.minLado) {
    const l = Math.min(lado, C.maxLado);
    return { alto, gente: true, panel: true, lado: l, cols: l + 'px ' + C.fina + 'px auto ' + C.fina + 'px ' + l + 'px' };
  }
  let a = alto;
  const sobra = (x) => ancho - (2 * C.fina + vw(x) + 3 * C.hueco);
  if (sobra(a) < C.minPanel) a = Math.max(300, Math.floor(((ancho - 2 * C.fina - 3 * C.hueco - C.minPanel - 4) * 16) / 9));
  const panel = Math.max(C.minPanel, Math.min(C.maxPanel, sobra(a)));
  return { alto: a, gente: false, panel: true, lado: 0, cols: C.fina + 'px auto ' + C.fina + 'px ' + panel + 'px' };
}

/** lo que va debajo del video horizontal: el título (dos renglones), la ronda y el canal, y «Después vuelven los shorts» */
const PC_FICHA_H = 190;
/**
 * 🎞️ LAS COLUMNAS CON UN VIDEO HORIZONTAL CORRIENDO (25/11/2026, la A). El centro pasa a 16:9 y, para que el video no quede
 * del ancho de un short, los dos costados bajan a su mínimo (300) y el centro toma lo demás, sin pasarse del alto (debajo va
 * su ficha). Si así el video quedara de menos de 480 de ancho (tablet acostada, ~1024–1180), se va el panel: lista · video ·
 * flechas, y las acciones van debajo del video. Las dos de afuera siguen iguales, así el video queda en el medio
 */
export function columnasH(ancho, alto) {
  const C = PC_COL;
  const max16 = Math.max(320, Math.floor(((alto - PC_FICHA_H - PC_CTL) * 16) / 9));
  let centro = Math.min(ancho - 2 * C.minPanel - 2 * C.fina - 4 * C.hueco, max16);
  if (centro >= 480) {
    const lado = Math.min(C.maxLado, Math.floor((ancho - centro - 2 * C.fina - 4 * C.hueco) / 2));
    return { alto, gente: true, panel: true, lado, centro, cols: lado + 'px ' + C.fina + 'px ' + centro + 'px ' + C.fina + 'px ' + lado + 'px' };
  }
  centro = Math.max(320, Math.min(ancho - C.minPanel - C.fina - 2 * C.hueco, max16));
  return { alto, gente: true, panel: false, lado: C.minPanel, centro, cols: C.minPanel + 'px ' + centro + 'px ' + C.fina + 'px' };
}

/** las medidas fijas del celular: la barra de arriba, el progreso, la ficha, la fila o la columna de acciones */
const CEL = { arriba: 48, prog: 14, ficha: 66, fila: 62, col: 58, gap: 8, borde: 8, ctl: 38 };

/**
 * 📐 Dónde va el video en el celular: dos maneras de acomodar las cinco acciones y se queda la que deja el video MÁS GRANDE.
 * AL COSTADO (una columna a la derecha del video) gana en pantallas anchas o cortas —tablet, 360×640—; ABAJO (una fila del
 * ancho del video) en las largas y angostas, que son casi todos los celulares: a 390×844 el video pasa de 306 a ~330 de ancho.
 * Centrado siempre que haya lugar: con la columna, si no entra a los dos lados, se centra en lo que queda a su izquierda.
 */
export function geometria(W, H) {
  const top = CEL.arriba + CEL.prog;
  const alto = H - top - CEL.ctl - CEL.gap - CEL.ficha - CEL.borde;
  const ancho = (hMax, wMax) => Math.max(150, Math.min(wMax, (hMax * 9) / 16));
  const lado = ancho(alto, W - 2 * CEL.borde - CEL.col - CEL.gap);
  const abajo = ancho(alto - CEL.fila, W - 2 * CEL.borde);
  const modo = abajo >= lado ? 'abajo' : 'lado';
  const vw = Math.floor(modo === 'abajo' ? abajo : lado);
  const vh = Math.floor((vw * 16) / 9);
  const lateral = CEL.col + CEL.gap;
  let vx = Math.round((W - vw) / 2);
  if (modo === 'lado' && vx < lateral + CEL.borde) vx = Math.max(CEL.borde, Math.round((W - lateral - vw) / 2));
  const fichaY = top + vh + CEL.ctl + CEL.gap;
  return { modo, vx, vy: top, vw, vh, fichaY, filaY: fichaY + CEL.ficha, colX: vx + vw + CEL.gap };
}

/**
 * ↕ La entrada al pasar de reel: desde el lado al que se fue (el siguiente sube, el anterior baja), sólo `transform` y
 * `opacity`, 280 ms con una salida fuerte (Emil: lo que entra, ease-out). Por la API de animaciones y no por una clase: se
 * puede interrumpir si pasas rápido, y no hace falta volver a montar el reproductor. Con «reducir movimiento», sólo se funde
 */
function useEntrada(ref, k, dir, px) {
  const antes = useRef(k);
  useEffect(() => {
    if (antes.current === k) return;
    antes.current = k;
    const el = ref.current;
    if (!el || !el.animate) return;
    const quieto = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const desde = quieto ? { opacity: 0.5 } : { opacity: 0.25, transform: 'translateY(' + dir * px + 'px)' };
    const hasta = quieto ? { opacity: 1 } : { opacity: 1, transform: 'translateY(0)' };
    el.animate([desde, hasta], { duration: quieto ? 140 : 280, easing: 'cubic-bezier(.23,1,.32,1)' });
  }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
}

// ═══════════════════════════════ EL CELULAR (la E) ═══════════════════════════════
function HojaBusca({ F, cerrar, auto = true }) {
  const [q, setQ] = useState('');
  // 🧭 sin nada escrito, debajo del buscador va «¿Qué quieres ver?» (02/12/2026)
  return (
    <div className="rls-bv cel">
      <b className="rls-hoja-t">¿Qué quieres ver?</b>
      <CajaBusca q={q} setQ={setQ} auto={auto} />
      {q.trim() ? <Resultados F={F} q={q} alTocar={cerrar} /> : <QueVer F={F} cerrar={cerrar} caras={8} />}
    </div>
  );
}

function ReelsCel({ F }) {
  const caja = useRef(null);
  const [medida, setMedida] = useState({ w: 390, h: 760, abajo: 64 });
  const [modo, setModo] = useState('menu');
  const [hoja, setHoja] = useState('');
  const [aviso, setAviso] = useState(null);
  const [copiado, setCopiado] = useState(false);
  const cambiando = useRef(false);
  const reloj = useRef(0);
  useEffect(() => () => clearTimeout(reloj.current), []);
  // 🎞️ con un horizontal («Videos») el reproductor NO se esconde al pausar: todo lo nuestro va debajo, nada encima
  const enClip = useRef(false);
  enClip.current = !!F.clip;
  const yt = useReproductor({
    alTerminar: () => { cambiando.current = true; F.siguiente(); },
    alPausar: () => { if (!cambiando.current && !enClip.current) setModo('menu'); },
    alCorrer: () => { cambiando.current = false; setModo('teatro'); },
  });
  // la barra de abajo de la página queda a la vista: el escenario termina donde ella empieza
  useLayoutEffect(() => {
    const mide = () => {
      const el = caja.current;
      if (!el) return;
      const raiz = el.getRootNode();
      const tb = raiz && raiz.querySelector ? raiz.querySelector('.tabbar') : null;
      const abajo = tb ? tb.getBoundingClientRect().height : 0;
      setMedida({ w: window.innerWidth, h: window.innerHeight - abajo, abajo });
    };
    mide();
    window.addEventListener('resize', mide);
    return () => window.removeEventListener('resize', mide);
  }, []);
  // sin el scroll de la página detrás
  useEffect(() => {
    const html = document.documentElement;
    const antes = html.style.overflow;
    html.style.overflow = 'hidden';
    return () => { html.style.overflow = antes; };
  }, []);
  // al cambiar de reel con el reproductor creado, se carga ahí mismo
  const ultimo = useRef('');
  useEffect(() => {
    if (!F.ahora || !yt.activo || F.ahora.vid === ultimo.current) return;
    ultimo.current = F.ahora.vid;
    cambiando.current = true;
    yt.poner(F.ahora.vid);
    setModo('teatro');
    setCopiado(false);
  }, [F.ahora, yt.activo]); // eslint-disable-line react-hooks/exhaustive-deps
  // ▶ solo al abrir la página (una vez): el primero corre mudo
  const arranco = useRef(false);
  useEffect(() => {
    if (arranco.current || !F.ahora || yt.activo) return;
    arranco.current = true;
    ultimo.current = F.ahora.vid;
    yt.poner(F.ahora.vid, !F.clip);
    setModo('teatro');
  }, [F.ahora]); // eslint-disable-line react-hooks/exhaustive-deps
  const reproducir = () => {
    if (!F.ahora) return;
    setHoja('');
    if (!yt.activo) { ultimo.current = F.ahora.vid; yt.poner(F.ahora.vid); } else yt.play();
    setModo('teatro');
  };
  const pausarMenu = () => { if (yt.activo) yt.pausa(); setModo('menu'); };
  // deslizar con el dedo: sobre todo lo nuestro (el reproductor se queda con sus toques)
  const t0 = useRef(null);
  const toca = {
    onTouchStart: (e) => { const p = e.touches[0]; t0.current = { x: p.clientX, y: p.clientY, t: Date.now() }; },
    onTouchEnd: (e) => {
      const a = t0.current; t0.current = null;
      // en «Videos» el dedo baja la lista: deslizar no pasa de reel
      if (!a || hoja || F.clip) return;
      const p = e.changedTouches[0];
      const dy = p.clientY - a.y; const dx = p.clientX - a.x;
      const rapido = Math.abs(dy) / Math.max(1, Date.now() - a.t) > 0.5;
      if (Math.abs(dy) > Math.abs(dx) && (Math.abs(dy) > 60 || (rapido && Math.abs(dy) > 24))) { if (dy < 0) F.siguiente(); else F.anterior(); }
    },
  };
  const avisa = (txt, deshacer) => { setAviso({ txt, deshacer }); clearTimeout(reloj.current); reloj.current = setTimeout(() => setAviso(null), 5000); };
  // ↕ al pasar de reel, el video y su ficha entran desde el lado al que se fue (ver `useEntrada`)
  const cajaVideo = useRef(null);
  const fichaRef = useRef(null);
  const vidAhora = F.cur ? F.cur.vid : '';
  useEntrada(cajaVideo, vidAhora, F.dir, 28);
  useEntrada(fichaRef, vidAhora, F.dir, 10);
  // Esc cierra la hoja abierta
  useEffect(() => {
    if (!hoja) return undefined;
    const k = (e) => { if (e.key === 'Escape') setHoja(''); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [hoja]);
  const r = F.cur;
  if (!r) {
    return (
      <div className="rls rls-cel menu" ref={caja} style={{ bottom: medida.abajo }}>
        <div className="rls-fin">
          <span className="tag">VIDEOS</span>
          <b>{VACIO[F.filtro] || 'Todavía no hay reels'}</b>
          <p>{VACIO_P[F.filtro] || 'Llegan más cada lunes.'}</p>
          <button type="button" className="rls-bt prim" onClick={() => F.elegir.filtro(F.filtro === 'todo' && !F.sv ? 'vistos' : 'todo')}>{F.filtro === 'todo' && !F.sv ? 'Ver los vistos' : 'Ver Para ti'}</button>
        </div>
      </div>
    );
  }
  // 📐 EL VIDEO LO MÁS GRANDE QUE ENTRE (8.16, ver `geometria()`): el mismo rectángulo para el reproductor y para su póster,
  // así que pausar no mueve nada; lo demás se alinea a sus bordes
  const G = geometria(medida.w, medida.h);
  const filtroN = etiquetaDe(F);
  const batalla = batallaDe(r);
  const verBatalla = () => {
    pausarMenu();
    setHoja('');
    if (batalla) abrirVideo({ vid: batalla, tit: r.gente.map(nombre).join(' vs '), link: 'https://www.youtube.com/watch?v=' + batalla });
    else location.hash = perfilDe(r.gente[0]);
  };
  const nombres = r.gente.map(nombre).join(' vs ');
  const enviar = () => compartir(r, (c) => { setCopiado(c); if (c) avisa('Link copiado'); });
  // 🎞️ «VIDEOS» (la A en el celular, 25/11/2026): el horizontal arriba a todo el ancho, como YouTube en el celular, y debajo su
  // ficha, las acciones, tu gente y la lista. Es el MISMO `.rls-vid` con otro rectángulo: el reproductor no se vuelve a crear
  const c = F.clip;
  const corriendo = (modo === 'teatro' && !F.fin) || !!c;
  const v16 = Math.round(((medida.w - 2 * CEL.borde) * 9) / 16);
  const rect = c ? { left: CEL.borde, top: CEL.arriba, width: medida.w - 2 * CEL.borde, height: v16 } : { left: G.vx, top: G.vy, width: G.vw, height: G.vh };
  const cabX = c ? { left: CEL.borde, right: CEL.borde } : { left: G.vx, right: medida.w - G.vx - G.vw };
  const linkC = c ? 'https://www.youtube.com/watch?v=' + c.vid : '';
  const kc = c ? corto(c.t) : null;
  // el progreso: un segmento por reel cargado, del ancho del video (como las historias); el blanco es el que ves
  const lineas = Array.from({ length: Math.min(F.cargados, F.lista.length) }, (_, j) => j);
  // las acciones, iguales corriendo y en pausa: al costado o en una fila, según `G.modo`. AL COSTADO la columna es del alto
  // del video y las reparte de borde a borde (8.17, Dlx al verlo en su celular: «lo veo algo vacío»: los cinco quedaban
  // abajo y arriba sobraba una franja del alto del video). Ahí suma las dos que en la fila viven en «Más» —¿Quién ganó? y
  // la batalla—, si entran
  const extras = G.modo === 'lado' && G.vh >= 7 * 62;
  const Acciones = (
    <div className={'rls-acc ' + G.modo} style={G.modo === 'abajo' ? { left: G.vx, top: G.filaY, width: G.vw } : { left: G.colX, top: G.vy, height: G.vh }}>
      <button type="button" className="rls-ac" aria-label={'La ficha de ' + nombres} onClick={() => { pausarMenu(); setHoja('ficha'); }}>
        <Cara liga={F.liga} g={r.gente[0]} cls="rls-cara" /><span>Ficha</span></button>
      <button type="button" className={'rls-ac' + (F.ardido ? ' ardido' : '')} aria-pressed={F.ardido} onClick={F.darFuego}>
        <Ico n="fuego" lleno={F.ardido} t={26} /><span>Fuego</span></button>
      {extras && r.gente.length >= 2 ? (
        <button type="button" className="rls-ac" onClick={() => { pausarMenu(); setHoja('voto'); }}><span className="rls-vs" aria-hidden="true">VS</span><span>¿Quién?</span></button>
      ) : null}
      {extras ? <button type="button" className="rls-ac" onClick={verBatalla}><Ico n="batalla" t={24} /><span>{batalla ? 'Batalla' : 'Perfil'}</span></button> : null}
      <button type="button" className="rls-ac" aria-pressed={F.guardado} onClick={() => { if (F.guardar()) avisa('Guardado: lo encuentras en «Guardados»'); }}>
        <Ico n="guardar" lleno={F.guardado} t={24} /><span>{F.guardado ? 'Guardado' : 'Guardar'}</span></button>
      <button type="button" className="rls-ac" onClick={enviar}><Ico n="enviar" t={24} /><span>Enviar</span></button>
      <button type="button" className="rls-ac" onClick={() => { pausarMenu(); setCopiado(false); setHoja('mas'); }}><Ico n="mas" t={24} /><span>Más</span></button>
    </div>
  );
  return (
    <div className={'rls rls-cel ' + (corriendo ? 'teatro' : 'menu')} ref={caja} style={{ bottom: medida.abajo }} {...toca}>
      {/* la luz del teatro: la misma miniatura, desenfocada, detrás de todo; entra fundiéndose con cada reel */}
      {c ? <img key={c.vid} className="rls-luz" alt="" src={'https://i.ytimg.com/vi/' + c.vid + '/mqdefault.jpg'} /> : <Poster key={r.vid} vid={r.vid} cls="rls-luz" />}
      <p className="rls-sr" aria-live="polite">{c ? 'Video: ' + (kc.t || c.gente.map(nombre).join(' vs ')) + ', ' + mmss(c.seg) : F.fin ? 'Viste todo lo nuevo' : 'Reel ' + (F.i + 1) + ' de ' + F.lista.length + ': ' + nombres}</p>

      {F.fin && !c ? (
        <div className="rls-fin">
          <span className="tag">VIDEOS</span>
          <b>Viste todo lo nuevo</b>
          <p>Llegan más cada lunes. Mientras, mira quién está arriba o lo que viene en la Liga.</p>
          <a className="rls-bt prim" href="#/ranking/global">Ver el Ranking global</a>
          <a className="rls-bt" href="#/eventos">Los próximos eventos de la Liga</a>
          <button type="button" className="rls-bt sin" onClick={F.deNuevo}>Volver al primero</button>
        </div>
      ) : (
        <>
          <div className="rls-cab" style={cabX}>
            {/* 🎞️ «Shorts | Videos» a la vista (la crítica de la maqueta: dentro de «Para ti ▾» no se encontraba); el filtro pasa a «Más» */}
            {F.clips.length ? (
              <div className="rls-sv" role="group" aria-label="Shorts o videos">
                <button type="button" aria-pressed={!c} className={c ? '' : 'on'} onClick={F.soltarClip}>Shorts</button>
                <button type="button" aria-pressed={!!c} className={c ? 'on' : ''} onClick={() => { if (!c) { setHoja(''); F.verClip(F.clips[0]); } }}>Videos</button>
              </div>
            ) : (
              <button type="button" className="rls-filtro" aria-haspopup="dialog" onClick={() => { pausarMenu(); setHoja('filtros'); }}>{filtroN}<Ico n="abajo" t={18} /></button>
            )}
            {/* 🧭 «Qué ver» (02/12/2026): era una lupa sola; abre el buscador con «¿Qué quieres ver?» debajo */}
            <button type="button" className="rls-qv-cel" aria-label={'¿Qué quieres ver? Ahora: ' + filtroN} aria-haspopup="dialog" onClick={() => { pausarMenu(); setHoja('buscar'); }}><Ico n="buscar" t={18} /><span>Qué ver</span></button>
            {yt.mudo ? <button type="button" className="rls-sonido" onClick={() => yt.sonido(true)}><Ico n="mudo" t={18} />{medida.w < 520 && F.clips.length ? 'Sonido' : 'Toca para el sonido'}</button>
              : <button type="button" className="rls-ib" aria-label="Silenciar" onClick={() => yt.sonido(false)}><Ico n="sonido" /></button>}
          </div>
          {c ? null : (
            <nav className="rls-prog" aria-label="Ir a otro reel" style={{ left: G.vx, width: G.vw, top: CEL.arriba }}>
              {lineas.map((j) => (
                <button key={j} type="button" aria-label={'Reel ' + (j + 1) + ': ' + F.lista[j].gente.map(nombre).join(' vs ')} aria-current={j === F.i ? 'true' : undefined}
                  className={j === F.i ? 'on' : j < F.i ? 'visto' : ''} onClick={() => F.ir(j)}><i /></button>
              ))}
            </nav>
          )}
          <div className={'rls-vid' + (c ? ' hz' : '')} ref={cajaVideo} style={rect}>
            <div className={'rls-ytcaja' + (corriendo ? '' : ' oculto')}>{yt.marco}</div>
            {corriendo ? null : (
              <button type="button" className="rls-vid-poster" onClick={reproducir} aria-label={yt.activo ? 'Seguir viendo' : 'Ver el video'}>
                <Poster vid={r.vid} cls="rls-poster" alt={r.t || nombres} />
                <span className="rls-play"><Ico n="play" t={40} /></span>
              </button>
            )}
          </div>
          {F.fin && !c ? null : <Controles yt={yt} alPlay={reproducir} clase="cel" teclas style={{ left: rect.left, top: rect.top + rect.height, width: rect.width, height: CEL.ctl }} />}
          {c ? (
            <div className="rls-cel-v" style={{ top: CEL.arriba + v16 + CEL.ctl + CEL.gap }}>
              <div className="rls-cel-vf">
                <b>{kc.t || c.gente.map(nombre).join(' vs ')}</b>
                <small>{[kc.r, c.canal, mmss(c.seg)].filter(Boolean).join(' · ')}</small>
              </div>
              <div className="rls-cel-vacc">
                <button type="button" className={'rls-ac' + (F.ardido ? ' ardido' : '')} aria-pressed={F.ardido} onClick={F.darFuego}><Ico n="fuego" lleno={F.ardido} t={24} /><span>Fuego</span></button>
                <button type="button" className={'rls-ac' + (copiado ? ' ok' : '')} onClick={async () => { try { await navigator.clipboard.writeText(linkC); setCopiado(true); avisa('Link copiado'); } catch (e) { /* sin portapapeles */ } }}>
                  <Ico n={copiado ? 'listo' : 'copiar'} t={22} /><span>{copiado ? 'Copiado' : 'Link'}</span></button>
                <a className="rls-ac" href={linkC} target="_blank" rel="noopener noreferrer"><Ico n="yt" t={22} /><span>YouTube</span></a>
                <a className="rls-ac" href={perfilDe(c.gente[0])}><Ico n="persona" t={22} /><span>Perfil</span></a>
                <button type="button" className="rls-ac" onClick={F.soltarClip}><Ico n="arriba" t={22} /><span>Shorts</span></button>
              </div>
              <FilaGente F={F} n={5} cara={48} />
              <div className="rls-cv-l cel" style={{ '--rls-cl-th': Math.min(170, Math.round((medida.w - 16) * 0.4)) + 'px' }}>
                <div className="sec-t rls-gf-t"><h2>Videos</h2><CortosLargos F={F} /><small>{F.clips.length}</small></div>
                {F.clips.map((x) => <FilaClip key={x.vid} F={F} c={x} on={x.vid === c.vid} />)}
              </div>
            </div>
          ) : null}
          {c ? null : <div className="rls-ficha" ref={fichaRef} style={{ left: G.vx, top: G.fichaY, width: G.modo === 'lado' ? G.vw + CEL.gap + CEL.col : G.vw }}>
            <div className="rls-ficha-1">
              <button type="button" className="rls-ficha-n" onClick={() => { pausarMenu(); setHoja('ficha'); }}>
                <b>{nombres}</b><span>{r.gente.map(puestoDe).join(' · ')}</span></button>
              {sigueble(r.gente[0]) ? <button type="button" className={'rls-perfil' + (F.loSigo(r.gente[0]) ? ' on' : '')} aria-pressed={F.loSigo(r.gente[0])}
                onClick={() => F.seguir(r.gente[0])}>{F.loSigo(r.gente[0]) ? 'Siguiendo' : 'Seguir'}</button> : null}
            </div>
            <span className="rls-t2">{r.t || nombres}</span>
            <span className="rls-canal">{r.gente.map((g) => g.cc).filter(Boolean).slice(0, 2).map((cc, j) => <Bandera key={cc + j} cc={cc} cls="rls-flag" />)}{r.canal}{r.hoy ? <em className="rls-hoy">La Liga · hoy · {quedan(r.vence)}</em> : deLaLiga(r) ? <em>De la Liga</em> : dePlaza(r) ? <em>Del under</em> : null}</span>
          </div>}
          {c ? null : Acciones}
          {!c && G.modo === 'lado' && G.vx >= CEL.col + CEL.gap + CEL.borde ? (
            <CarasGente F={F} cuantas={Math.floor(G.vh / 66)} style={{ left: G.vx - CEL.gap - CEL.col, top: G.vy, height: G.vh }} />
          ) : null}
        </>
      )}

      {aviso && !hoja ? (
        <div className="rls-aviso" role="status"><span>{aviso.txt}</span>
          {aviso.deshacer ? <button type="button" onClick={() => { aviso.deshacer(); setAviso(null); }}>Deshacer</button> : null}</div>
      ) : null}

      {hoja ? (
        <div className="rls-velo" onClick={(e) => { if (e.target === e.currentTarget) setHoja(''); }}>
          <div className="rls-hoja" role="dialog" aria-modal="true"
            aria-label={hoja === 'ficha' ? 'La ficha' : hoja === 'voto' ? '¿Quién ganó?' : hoja === 'filtros' || hoja === 'buscar' ? '¿Qué quieres ver?' : 'Más opciones'}>
            <span className="rls-asa" aria-hidden="true" />
            {hoja === 'buscar' ? <HojaBusca F={F} cerrar={() => setHoja('')} /> : hoja === 'voto' ? <Voto r={r} clase="cel" /> : hoja === 'filtros' ? (
              <HojaBusca F={F} cerrar={() => setHoja('')} auto={false} />
            ) : hoja === 'ficha' ? (
              <>
                {r.t ? <p className="rls-hoja-p">{r.t}</p> : null}
                {r.gente.map((g) => (
                  <div key={g.k} className="rls-fila-c">
                    <a className="rls-fila" href={perfilDe(g)}>
                      <Cara liga={F.liga} g={g} cls="rls-cara g" />
                      <span><b>{nombre(g)} <Bandera cc={g.cc} cls="rls-flag" /></b>
                        <small>{[g.cc ? nombrePais(g.cc) : '', puestoDe(g) + (g.pos ? ' del Ranking global' : '')].filter(Boolean).join(' · ')}</small></span>
                    </a>
                    {sigueble(g) ? <button type="button" className={'rls-seguir' + (F.loSigo(g) ? ' on' : '')} aria-pressed={F.loSigo(g)} onClick={() => F.seguir(g)}>
                      {F.loSigo(g) ? 'Siguiendo' : 'Seguir'}</button> : null}
                  </div>
                ))}
                <a className="rls-bt prim" href={perfilDe(r.gente[0])}>Ver su perfil entero</a>
              </>
            ) : (
              <>
                {/* el filtro vive acá desde que arriba va «Shorts | Videos» */}
                {F.clips.length ? <button type="button" className="rls-op" onClick={() => setHoja('filtros')}><Ico n="abajo" t={20} />Qué ver: {filtroN}</button> : null}
                {r.gente.length >= 2 ? <button type="button" className="rls-op" onClick={() => setHoja('voto')}><span className="rls-vs" aria-hidden="true">VS</span>¿Quién ganó? Vota</button> : null}
                <button type="button" className="rls-op" onClick={verBatalla}><Ico n="batalla" t={20} />{batalla ? 'Ver la batalla completa' : 'Sus batallas'}</button>
                <button type="button" className={'rls-op' + (copiado ? ' ok' : '')} onClick={async () => { try { await navigator.clipboard.writeText(linkDe(r.vid)); setCopiado(true); } catch (e) { /* sin portapapeles */ } }}>
                  <Ico n={copiado ? 'listo' : 'copiar'} t={20} />{copiado ? 'Copiado' : 'Copiar el link'}</button>
                <button type="button" className="rls-op" onClick={() => {
                  const canal = r.canal; const desde = F.i;
                  F.menos(canal); setHoja(''); F.siguiente();
                  avisa('Vas a ver menos de ' + canal, () => { F.nomenos(canal); F.ir(desde); });
                }}><Ico n="no" t={20} />No me interesa: menos de {r.canal}</button>
                <a className="rls-op" href="#/ranking/global"><Ico n="persona" t={20} />Ver dónde están en el Ranking global</a>
                {r.propio ? null : <a className="rls-op" href={'https://www.youtube.com/shorts/' + r.vid} target="_blank" rel="noopener noreferrer"><Ico n="yt" t={20} />Verlo en YouTube</a>}
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ═══════════════════════════════ LA COMPU (la D) ═══════════════════════════════
/**
 * 👤 LA COLUMNA DE LA GENTE (8.14, como los canales de Twitch): a quién sigues y a quién recomendamos, cada uno con cuántos
 * reels tiene. Tocar a alguien lleva a su próximo reel (`F.irA`). Recomendados: los que más reels tienen y no sigues, y a
 * igual cantidad el mejor del Ranking global. El que está en el reel de ahora queda marcado
 */
/** 👤 quién tiene reels, con cuántos: los que sigues (`sigo`) y los recomendados (`rec`: los que más tienen y no sigues, y a
 *  igual cantidad el mejor del Ranking global). Para la columna de la compu y la de caras del celular */
function useGente(F, nSigo = 12, nRec = 8) {
  const gente = useMemo(() => {
    const m = new Map();
    for (const r of F.todos) {
      for (const g of r.gente) {
        if (g.socio) continue;
        const id = idDe(g);
        const x = m.get(id) || { g, n: 0 };
        x.n++;
        m.set(id, x);
      }
    }
    return [...m.values()];
  }, [F.todos]);
  const sigo = gente.filter((x) => F.loSigo(x.g)).sort((a, b) => b.n - a.n).slice(0, nSigo);
  const rec = gente.filter((x) => !F.loSigo(x.g))
    .sort((a, b) => b.n - a.n || (a.g.pos || 9999) - (b.g.pos || 9999)).slice(0, nRec);
  const ahora = new Set(F.ahora ? F.ahora.gente.map(idDe) : []);
  return { sigo, rec, ahora };
}

/**
 * 👤 LA GENTE EN CARAS (8.17), a la izquierda del video en el celular y la tablet cuando sobra lugar a ese lado (tablet
 * parada: 155 px vacíos). Es la columna de Twitch cerrada: sólo caras con el nombre corto, primero a quien sigues; en espejo
 * con la de acciones de la derecha, del mismo ancho y del alto del video. Tocar una cara lleva a su próximo reel
 */
function CarasGente({ F, style, cuantas }) {
  const { sigo, rec, ahora } = useGente(F, cuantas, cuantas);
  const xs = [...sigo.map((x) => [x, true]), ...rec.map((x) => [x, false])].slice(0, cuantas);
  if (!xs.length) return null;
  return (
    <nav className="rls-caras-cel" style={style} aria-label="Gente con videos">
      {xs.map(([x, sigue]) => (
        <button key={idDe(x.g)} type="button" className={'rls-ac' + (ahora.has(idDe(x.g)) ? ' on' : '') + (sigue ? ' sigue' : '')}
          aria-current={ahora.has(idDe(x.g)) || undefined} aria-label={nombre(x.g) + (sigue ? ', la sigues' : '') + ', ' + x.n + ' reels'}
          onClick={() => F.irA(x.g)}>
          <Cara liga={F.liga} g={x.g} cls="rls-cara" /><span>{nombre(x.g)}</span>
        </button>
      ))}
    </nav>
  );
}

/**
 * 🎞️ UNA FILA DE LA LISTA DE VIDEOS HORIZONTALES (la A, «La cartelera», como «A continuación» de YouTube): la miniatura 16:9
 * con su duración, el título sin el evento y la ronda con el canal. El que corre dice «Sonando»; el de alguien que sigues,
 * «De tu gente». Para la columna de la compu y para la lista del celular
 */
function FilaClip({ F, c, on, alTocar }) {
  const k = corto(c.t);
  const titulo = k.t || c.gente.map(nombre).join(' vs ');
  const tuyo = c.gente.some(F.loSigo);
  return (
    <button type="button" className={'rls-cl' + (on ? ' on' : '')} aria-current={on || undefined}
      aria-label={titulo + ', ' + c.canal + ', ' + mmss(c.seg)} onClick={() => { F.verClip(c); if (alTocar) alTocar(); }}>
      <span className="rls-cl-th">
        <img alt="" loading="lazy" decoding="async" src={'https://i.ytimg.com/vi/' + c.vid + '/hq720.jpg'}
          onError={(e) => { if (!e.currentTarget.dataset.mq) { e.currentTarget.dataset.mq = '1'; e.currentTarget.src = 'https://i.ytimg.com/vi/' + c.vid + '/mqdefault.jpg'; } }} />
        <em>{mmss(c.seg)}</em>
      </span>
      <span className="rls-cl-tx">
        {on ? <span className="rls-cl-son"><i aria-hidden="true"><u /><u /><u /></i>Sonando</span> : null}
        <b>{titulo}</b>
        <small>{[k.r, c.canal].filter(Boolean).join(' · ')}</small>
        {!on && posDe(c.vid) ? <small className="sigue">Sigue en {mmss(posDe(c.vid))}</small>
          : !on && F.modoClips !== 'vistos' && F.yaVisto(c.vid) ? <small className="visto">Visto</small> : tuyo && !on ? <small className="tuyo">De tu gente</small> : null}
      </span>
    </button>
  );
}

/**
 * 👤 TU GENTE EN UNA FILA (la A): caras con su nombre, como las historias de Instagram, primero a quien sigues y después los
 * que más reels tienen. Aro verde = la sigues; magenta = sale en lo que suena. En la compu NADA SE DESLIZA DE COSTADO (con el
 * mouse no se puede: ver la memoria «pc-sin-filas-de-costado»): ‹ › pasa de a una tanda, flechas de 44 px (Fitts)
 */
function FilaGente({ F, n, cara = 56 }) {
  const { sigo, rec, ahora } = useGente(F, 12, 30);
  const todos = [...sigo.map((x) => [x, true]), ...rec.map((x) => [x, false])];
  const [pag, setPag] = useState(0);
  const pags = Math.max(1, Math.ceil(todos.length / n));
  const p = Math.min(pag, pags - 1);
  if (!todos.length) return null;
  return (
    <div className="rls-gf">
      <div className="sec-t rls-gf-t"><h2>{sigo.length ? 'Tu gente' : 'Gente con videos'}</h2>
        {pags > 1 ? (
          <span className="rls-gf-fl">
            <button type="button" className="rls-ib" aria-label="Gente anterior" disabled={p === 0} onClick={() => setPag(p - 1)}><Ico n="izq" t={18} /></button>
            <button type="button" className="rls-ib" aria-label="Ver más gente" disabled={p >= pags - 1} onClick={() => setPag(p + 1)}><Ico n="der" t={18} /></button>
          </span>
        ) : null}
      </div>
      <div className="rls-gf-caras" style={{ gridTemplateColumns: 'repeat(' + n + ',minmax(0,1fr))', '--rls-gf-cara': cara + 'px' }}>
        {todos.slice(p * n, p * n + n).map(([x, sigue]) => (
          <button key={idDe(x.g)} type="button" className={'rls-gf-c' + (sigue ? ' sigue' : '') + (ahora.has(idDe(x.g)) ? ' on' : '')}
            aria-current={ahora.has(idDe(x.g)) || undefined} aria-pressed={!!F.persona && F.persona.id === idDe(x.g)}
            aria-label={'Sólo ' + nombre(x.g) + (sigue ? ', la sigues' : '') + ', ' + x.n + (x.n === 1 ? ' video' : ' videos')}
            onClick={() => F.verPersona(x.g)}>
            <Cara liga={F.liga} g={x.g} cls="rls-cara" /><span>{nombre(x.g)}</span>
          </button>
        ))}
      </div>
      {F.persona ? (
        <p className="rls-gf-ley rls-gf-solo">Sólo {F.persona.n}<button type="button" onClick={F.todaLaGente}>Ver todos</button></p>
      ) : (
        <p className="rls-gf-ley">{sigo.length ? 'Aro verde: la sigues. Magenta: sale en lo que suena. Toca una cara: sólo esa persona' : 'Toca una cara para ver sólo a esa persona'}</p>
      )}
    </div>
  );
}

// 🔎 EL BUSCADOR DE VIDEOS (25/11/2026, Dlx: «necesitamos un buscador en lo de videos»). Busca en los shorts y en los videos
// de los canales por el título, el canal y la gente que sale, palabra por palabra y sin tildes («mecha fms» encuentra «Mecha
// en FMS Argentina»). Los shorts se abren en el feed (`irVid`); los videos, en el centro, como siempre
const SHORTS_MAX = 20, VIDEOS_MAX = 40;
const textoVideo = (x) => normN([x.t, x.canal, ...(x.gente || []).map(nombre)].join(' '));
function buscarVideos(F, q) {
  const ps = String(q || '').split(/\s+/).map(normN).filter(Boolean);
  if (!ps.length || ps.join('').length < 2) return null;
  const vale = (x) => { const t = textoVideo(x); return ps.every((w) => t.includes(w)); };
  const vistos = new Set();
  const shorts = [];
  for (const x of F.todos || []) {
    if (shorts.length >= SHORTS_MAX) break;
    if (!vistos.has(x.vid) && vale(x)) { vistos.add(x.vid); shorts.push(x); }
  }
  const clips = (F.todosClips || []).filter(vale).slice(0, VIDEOS_MAX);
  return { shorts, clips, n: shorts.length + clips.length };
}
function FilaShort({ F, r, alTocar }) {
  const titulo = r.t || r.gente.map(nombre).join(' vs ');
  return (
    <button type="button" className="rls-cl rls-bv-sh" aria-label={'Short: ' + titulo + ', ' + r.canal}
      onClick={() => { F.irVid(r.vid); if (alTocar) alTocar(); }}>
      <span className="rls-cl-th"><Poster vid={r.vid} cls="rls-bv-po" alt="" /><em>Short</em></span>
      <span className="rls-cl-tx"><b>{titulo}</b><small>{[r.gente.map(nombre).join(' vs '), r.canal].filter(Boolean).join(' · ')}</small></span>
    </button>
  );
}
function CajaBusca({ q, setQ, auto }) {
  return (
    <label className="rls-bv-in">
      <Ico n="buscar" t={18} />
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Busca un rapero, un evento o un canal"
        aria-label="Buscar videos" autoFocus={auto} enterKeyHint="search" />
      {q ? <button type="button" aria-label="Borrar la búsqueda" onClick={() => setQ('')}><Ico n="x" t={16} /></button> : null}
    </label>
  );
}
function Resultados({ F, q, alTocar }) {
  const res = useMemo(() => buscarVideos(F, q), [q, F.todos, F.todosClips]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!res) return null;
  if (!res.n) return <p className="rls-bv-nada">Nada con «{q.trim()}». Prueba con otro nombre, un evento o un canal.</p>;
  return (
    <div className="rls-bv-res">
      <small className="rls-bv-n">{res.n === 1 ? '1 video' : res.n + ' videos'}{res.shorts.length && res.clips.length ? ' · ' + res.shorts.length + ' shorts y ' + res.clips.length + ' horizontales' : ''}</small>
      {res.shorts.map((x) => <FilaShort key={'s' + x.vid} F={F} r={x} alTocar={alTocar} />)}
      {res.clips.map((c) => <FilaClip key={'c' + c.vid} F={F} c={c} on={!!F.clip && F.clip.vid === c.vid} alTocar={alTocar} />)}
    </div>
  );
}

/** ⏱️ «Cortos | Largos» (Dlx, 25/11/2026): hasta 5 min o más largos (batallas enteras, hasta una hora). Sin largos, no se dibuja */
function CortosLargos({ F }) {
  if (F.persona) return null;
  const ops = [['cortos', 'Cortos', 'Hasta 5 minutos'], ['largos', 'Largos', 'Más de 5 minutos'], ['vistos', 'Vistos', 'Los que ya viste']]
    .filter(([k]) => (k !== 'largos' || F.hayLargos) && (k !== 'vistos' || F.hayVistosC || F.modoClips === 'vistos'));
  if (ops.length < 2) return null;
  return (
    <span className="rls-sv chico" role="group" aria-label="Qué videos">
      {ops.map(([k, n, t]) => (
        <button key={k} type="button" aria-pressed={F.modoClips === k} className={F.modoClips === k ? 'on' : ''} onClick={() => F.setModoClips(k)} title={t}>{n}</button>
      ))}
    </span>
  );
}

/** 🎞️ LA COLUMNA IZQUIERDA DE LA COMPU (la A, «La cartelera», 25/11/2026): tu gente arriba y los videos horizontales abajo.
 *  La lista baja con la rueda (vertical sí se puede con el mouse) y el total va en su cabecera */
function ColVideos({ F, ancho }) {
  const n = ancho >= 520 ? 6 : ancho >= 380 ? 5 : 4;
  const [q, setQ] = useState('');
  const buscando = !!buscarVideos(F, q);
  return (
    <section className="rls-cv" aria-label="Tu gente y los videos horizontales" style={{ '--rls-cl-th': (ancho >= 520 ? 190 : ancho >= 380 ? 150 : 116) + 'px' }}>
      <CajaBusca q={q} setQ={setQ} />
      {buscando ? <div className="rls-cv-l"><div className="rls-cv-filas"><Resultados F={F} q={q} /></div></div> : <>
      <FilaGente F={F} n={n} cara={ancho >= 380 ? 56 : 48} />
      {F.clips.length ? (
        <div className="rls-cv-l">
          <div className="sec-t rls-gf-t"><h2>Videos</h2><CortosLargos F={F} /><small>{F.clips.length}</small></div>
          <div className="rls-cv-filas">
            {F.clips.map((c) => <FilaClip key={c.vid} F={F} c={c} on={!!F.clip && F.clip.vid === c.vid} />)}
          </div>
        </div>
      ) : null}
      </>}
    </section>
  );
}

function ReelsPc({ F }) {
  const [modo, setModo] = useState('menu');
  // 🧭 «¿Qué quieres ver?», abierto o no; se cierra con Esc o tocando afuera
  // (`false` cerrado; abierto, el alto de la franja: el panel va justo debajo)
  const [qv, setQv] = useState(false);
  const qvRef = useRef(null);
  const cabRef = useRef(null);
  useEffect(() => {
    if (qv === false) return undefined;
    const k = (e) => { if (e.key === 'Escape') setQv(false); };
    const fuera = (e) => {
      const el = qvRef.current;
      const t = e.composedPath ? e.composedPath() : [];
      if (el && !t.includes(el) && !t.some((n) => n && n.classList && n.classList.contains('rls-qv-b'))) setQv(false);
    };
    window.addEventListener('keydown', k);
    window.addEventListener('pointerdown', fuera);
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('pointerdown', fuera); };
  }, [qv !== false]); // eslint-disable-line react-hooks/exhaustive-deps
  const [copiado, setCopiado] = useState(false);
  const [aviso, setAviso] = useState(null);
  const cambiando = useRef(false);
  const reloj = useRef(0);
  useEffect(() => () => clearTimeout(reloj.current), []);
  // ▶ EN LA COMPU EL REPRODUCTOR NO SE ESCONDE AL PAUSAR (8.14, Dlx: «¿no se puede autoreproducir para así evitamos dar click
  // en el medio?»). Esconderlo es cosa del celular, donde el menú va ENCIMA del video; acá todo lo nuestro está al costado,
  // así que una pausa deja el de YouTube a la vista con su propio ▶, y pasar de reel lo arranca solo. La miniatura queda
  // sólo para el instante antes de que el reproductor exista
  const yt = useReproductor({
    alTerminar: () => { cambiando.current = true; F.siguiente(); },
    alPausar: () => {},
    alCorrer: () => { cambiando.current = false; setModo('teatro'); },
  });
  // lo que corre: el short o, si elegiste uno, el video horizontal (los dos en el MISMO reproductor, con `loadVideoById`)
  const ultimo = useRef('');
  useEffect(() => {
    if (!F.ahora || !yt.activo || F.ahora.vid === ultimo.current) return;
    ultimo.current = F.ahora.vid;
    cambiando.current = true;
    yt.poner(F.ahora.vid);
    setModo('teatro');
    setCopiado(false);
  }, [F.ahora, yt.activo]); // eslint-disable-line react-hooks/exhaustive-deps
  const arranco = useRef(false);
  useEffect(() => {
    if (arranco.current || !F.ahora || yt.activo) return;
    arranco.current = true;
    ultimo.current = F.ahora.vid;
    yt.poner(F.ahora.vid, !F.clip);
    setModo('teatro');
  }, [F.ahora]); // eslint-disable-line react-hooks/exhaustive-deps
  const reproducir = () => {
    if (!F.ahora) return;
    if (!yt.activo) { ultimo.current = F.ahora.vid; yt.poner(F.ahora.vid); } else yt.play();
    setModo('teatro');
  };
  // ↑ ↓ para pasar y F para el fuego (no mientras escribes); M, la barra espaciadora y ← → los atiende la barra (`Controles`)
  const teclas = useRef(null);
  teclas.current = (e) => {
    const t = e.composedPath ? e.composedPath()[0] : e.target;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '')) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); F.siguiente(); } else if (e.key === 'ArrowUp') { e.preventDefault(); F.anterior(); }
    else if (e.key === 'f' || e.key === 'F') F.darFuego();
  };
  useEffect(() => {
    const k = (e) => teclas.current(e);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  const avisa = (txt, deshacer) => { setAviso({ txt, deshacer }); clearTimeout(reloj.current); reloj.current = setTimeout(() => setAviso(null), 5000); };
  // 📐 EL ALTO DEL VIDEO SE MIDE, NO SE ADIVINA (8.16). Medido antes: con los avisos de arriba el video arrancaba en y≈430–510
  // y salía cortado abajo en los cuatro tamaños de compu (`100vh/z − 380` no los contaba). Ahora: desde donde empieza el
  // escenario hasta el borde de abajo de la pantalla, en px de adentro del zoom de la página (`.app{zoom}`), y se vuelve a
  // medir cuando algo de arriba cambia de alto: cerrar un aviso agranda el video. ⚠️ No se desplaza la página sola para
  // ganar lugar: la primera versión lo hacía y, con el margen de desplazamiento de la página, el video quedaba cortado igual
  // (y moverle la página a alguien no es «quieto»)
  const teatro = useRef(null);
  const [medida, setMedida] = useState({ alto: 560, cols: '', gente: true, panel: true, lado: 320, ancho: 1285, libre: 560 });
  useLayoutEffect(() => {
    const el = teatro.current;
    if (!el) return undefined;
    const app = el.closest ? el.closest('.app') : null;
    const mide = () => {
      const z = (app && parseFloat(getComputedStyle(app).zoom)) || 1;
      const caja = el.getBoundingClientRect();
      const top = caja.top + window.scrollY;
      const libre = (window.innerHeight - top) / z - 2 * PC_AIRE;
      const ancho = caja.width / z - 2 * PC_LADO;
      const alto = Math.round(Math.max(PC_MIN, Math.min(libre, 1100)));
      const x = { ...columnas(ancho, alto), ancho, libre: alto };
      setMedida((m) => (m.alto === x.alto && m.cols === x.cols && m.libre === x.libre && Math.abs(m.ancho - x.ancho) < 1 ? m : x));
    };
    mide();
    const ro = typeof ResizeObserver !== 'undefined' && app ? new ResizeObserver(mide) : null;
    if (ro) ro.observe(app);
    window.addEventListener('resize', mide);
    // y una mirada por segundo: cerrar un aviso de arriba no siempre le cambia el tamaño a `.app` (medido a 1920: el video se
    // quedaba con 176 px libres abajo). Sólo lee una posición; si no cambió, React no vuelve a dibujar nada
    const reloj = setInterval(mide, 1000);
    return () => { if (ro) ro.disconnect(); window.removeEventListener('resize', mide); clearInterval(reloj); };
  }, []);
  // ↕ al pasar de reel, el video y el contenido del panel entran desde el lado al que se fue; las cajas no se mueven
  const cajaVideo = useRef(null);
  const panelIn = useRef(null);
  const vidAhora = F.ahora ? F.ahora.vid : '';
  useEntrada(cajaVideo, vidAhora, F.dir, 22);
  useEntrada(panelIn, vidAhora, F.dir, 12);
  const r = F.ahora;
  const esClip = !!F.clip;
  // 🎞️ con un horizontal corriendo, las columnas de `columnasH()`; si no, las de siempre
  const M = esClip ? columnasH(medida.ancho, medida.libre) : medida;
  const conColumna = esClip || medida.gente;
  const fs = F.filtros;
  // 🎨 LA FRANJA, EN UNA SOLA FILA (8.16): la etiqueta y el título a la izquierda, los filtros a la derecha. Con el título de
  // 42 px, su bajada y las pestañas abajo se comía ~270 px del primer pliegue, que ahora son del video
  const cab = (
    <div className="escena rls-esc" ref={cabRef}>
      <div className="rls-esc-in">
        <div className="rls-esc-tx">
          <span className="tag">VIDEOS{F.temp ? ' · ' + F.temp : ''}</span>
          <h1 className="hero-ev rls-h1">Los momentos de las batallas</h1>
        </div>
        <div className="rls-esc-der">
          {/* 🎞️ donde la columna de los videos no entra al lado de un short (tablet acostada), se llega a ellos desde acá */}
          {!medida.gente && F.clips.length ? (
            <div className="rls-sv" role="group" aria-label="Shorts o videos">
              <button type="button" aria-pressed={!esClip} className={esClip ? '' : 'on'} onClick={F.soltarClip}>Shorts</button>
              <button type="button" aria-pressed={esClip} className={esClip ? 'on' : ''} onClick={() => { if (!esClip) F.verClip(F.clips[0]); }}>Videos</button>
            </div>
          ) : null}
          <button type="button" className={'rls-qv-b' + (qv !== false ? ' on' : '')} aria-expanded={qv !== false} aria-haspopup="dialog"
            onClick={() => setQv(qv !== false ? false : ((cabRef.current && cabRef.current.offsetTop + cabRef.current.offsetHeight) || 68))}>
            <b>¿Qué quieres ver?</b><span>{etiquetaDe(F)}</span><Ico n="abajo" t={16} /></button>
          <div className="rls-chips" role="group" aria-label="Qué ver">
            {fs.map(([k, n]) => <button key={k} type="button" aria-pressed={F.filtro === k && !F.sv} className={F.filtro === k && !F.sv ? 'on' : ''} onClick={() => F.elegir.filtro(k)}>{n}</button>)}
          </div>
        </div>
      </div>
    </div>
  );
  const panelQv = qv !== false ? (
    <div className="rls-qv-pop" ref={qvRef} role="dialog" aria-label="¿Qué quieres ver?" style={{ top: qv }}><QueVer F={F} cerrar={() => setQv(false)} /></div>
  ) : null;
  const estilo = { '--rls-alto': M.alto + 'px' };
  const grilla = M.cols ? { gridTemplateColumns: M.cols } : undefined;
  if (!r) {
    return (
      <section className="rls-pc">{cab}{panelQv}
        <div className="rls-pc-teatro" ref={teatro} style={estilo}>
          <div className="rls-pc-in"><div className="rls-pc-cuerpo vacio">
            {medida.gente ? <ColVideos F={F} ancho={320} /> : null}
            <div className="rls-vacio"><b>{VACIO[F.filtro] || 'Todavía no hay reels'}</b><p>{VACIO_P[F.filtro] || 'Llegan más cada lunes.'}</p>
              <button type="button" className="rls-btc" onClick={() => F.elegir.filtro(F.filtro === 'todo' && !F.sv ? 'vistos' : 'todo')}>{F.filtro === 'todo' && !F.sv ? 'Ver los vistos' : 'Ver Para ti'}</button></div>
          </div></div>
        </div>
      </section>
    );
  }
  const nombres = r.gente.map(nombre).join(' vs ');
  const batalla = esClip ? null : batallaDe(r);
  const k = corto(r.t);
  // el link: el de Reels para un short; para un horizontal, el de YouTube (Reels no abre un horizontal por su id)
  const link = esClip ? 'https://www.youtube.com/watch?v=' + r.vid : linkDe(r.vid);
  // «Lo que sigue» son los shorts desde el siguiente al que estabas viendo, también con un horizontal corriendo: al terminar
  // (o con ↓) vuelve el vertical con el siguiente
  const masReels = [1, 2, 3].map((j) => F.lista[F.i + j]).filter(Boolean);
  const vuelve = esClip ? F.lista[F.i + 1] || null : null;
  // el progreso, en vertical al lado del video (espejo de las flechas): hasta 9 segmentos alrededor del que ves
  const nCarg = Math.min(F.cargados, F.lista.length);
  const desde = Math.max(0, Math.min(F.i - 4, nCarg - 9));
  const lineas = Array.from({ length: Math.min(9, nCarg) }, (_, j) => desde + j).filter((j) => j < nCarg);
  // 🎭 EL ESCENARIO (8.14) y LA SIMETRÍA (8.16): gente · progreso · video · flechas · panel, con las dos columnas de afuera
  // del mismo ancho y las dos de adentro también, así el video queda exactamente en el medio. Las cinco del mismo alto que el
  // video, y adentro del panel cada cosa tiene su lugar fijo: pasar de reel no mueve ninguna caja
  return (
    <section className="rls-pc">
      {cab}{panelQv}
      <div className="rls-pc-teatro" ref={teatro} style={estilo}>
        <div className="rls-pc-luz" aria-hidden="true">{esClip ? <img key={r.vid} className="rls-luz" alt="" src={'https://i.ytimg.com/vi/' + r.vid + '/mqdefault.jpg'} /> : <Poster key={r.vid} vid={r.vid} cls="rls-luz" />}</div>
        <div className="rls-pc-in">
          {/* ⚠️ sin una clase «h» acá: hay una global con ese nombre que centra los hijos (el panel quedaba de 40 px) */}
          <div className="rls-pc-cuerpo" style={grilla}>
            {conColumna ? <ColVideos F={F} ancho={M.lado || 320} /> : null}
            {esClip && !M.panel ? null : (
              <nav className="rls-pc-prog" aria-label="Ir a otro reel">
                {esClip ? null : lineas.map((j) => (
                  <button key={j} type="button" aria-label={'Reel ' + (j + 1) + ': ' + F.lista[j].gente.map(nombre).join(' vs ')}
                    aria-current={j === F.i && !F.fin ? 'true' : undefined} className={j === F.i && !F.fin ? 'on' : j < F.i ? 'visto' : ''}
                    onClick={() => F.ir(j)}><i /></button>
                ))}
              </nav>
            )}
            {/* ⚠️ el reproductor es SIEMPRE el primer hijo de `.rls-pc-video`: con un horizontal sólo cambia de forma (16:9) y su
                ficha va como hermano debajo. Si cambiara de padre, React lo volvería a crear y se perdería lo que estaba corriendo */}
            <div className={'rls-pc-video con-ctl' + (esClip ? ' hz' : '')} ref={cajaVideo} style={esClip ? { width: M.centro } : undefined}>
              <div className={'rls-ytcaja' + ((modo === 'teatro' || yt.activo) && (!F.fin || esClip) ? '' : ' oculto')}>{yt.marco}</div>
              {F.fin && !esClip ? null : <Controles yt={yt} alPlay={reproducir} clase="pc" teclas />}
              {esClip ? (
                <div className="rls-pc-hf">
                  <b>{k.t || nombres}</b>
                  <small>{[k.r, r.canal, mmss(r.seg)].filter(Boolean).join(' · ')}</small>
                  <div className="rls-pc-hf-fila">
                    {vuelve ? (
                      <button type="button" className="rls-pc-vuelve" onClick={F.siguiente}>
                        <span className="rls-ib caja prim" aria-hidden="true"><Ico n="abajo" /></span>
                        <Poster vid={vuelve.vid} cls="rls-pc-vuelve-p" />
                        <span>Después vuelven los shorts<em>Sigue {vuelve.gente.map(nombre).join(' vs ')}, en vertical</em></span>
                      </button>
                    ) : null}
                    {M.panel ? null : (
                      <span className="rls-pc-hf-acc">
                        <button type="button" className={'rls-ib caja' + (F.ardido ? ' ardido' : '')} aria-pressed={F.ardido} aria-label="Fuego (tecla F)" onClick={F.darFuego}><Ico n="fuego" lleno={F.ardido} /></button>
                        <button type="button" className={'rls-ib caja' + (yt.mudo ? ' sonar' : '')} aria-label={yt.mudo ? 'Activar el sonido (tecla M)' : 'Silenciar (tecla M)'} onClick={() => yt.sonido(yt.mudo)}><Ico n={yt.mudo ? 'mudo' : 'sonido'} /></button>
                        <a className="rls-ib caja" href={link} target="_blank" rel="noopener noreferrer" aria-label="Verlo en YouTube"><Ico n="yt" /></a>
                      </span>
                    )}
                  </div>
                </div>
              ) : F.fin ? (
                <div className="rls-fin">
                  <span className="tag">VIDEOS</span>
                  <b>Viste todo lo nuevo</b>
                  <p>Llegan más cada lunes. Mientras, mira quién está arriba o lo que viene en la Liga.</p>
                  <a className="rls-bt prim" href="#/ranking/global">Ver el Ranking global</a>
                  <a className="rls-bt" href="#/eventos">Los próximos eventos de la Liga</a>
                  <button type="button" className="rls-bt sin" onClick={F.deNuevo}>Volver al primero</button>
                </div>
              ) : modo !== 'teatro' && !yt.activo ? (
                <button type="button" className="rls-pc-poster" onClick={reproducir} aria-label="Ver el video">
                  <Poster vid={r.vid} cls="rls-poster" alt={r.t || nombres} />
                  <span className="rls-play"><Ico n="play" t={44} /></span>
                </button>
              ) : null}
            </div>
            <div className="rls-pc-flechas">
              <button type="button" className="rls-ib caja" aria-label="Anterior (flecha arriba)" onClick={F.anterior}><Ico n="arriba" /></button>
              <button type="button" className="rls-ib caja prim" aria-label="Siguiente (flecha abajo)" onClick={F.siguiente}><Ico n="abajo" /></button>
            </div>
            {esClip && !M.panel ? null : <aside className="rls-pc-panel" aria-label={esClip ? 'Este video' : 'Este video'}>
              <div className="rls-pc-panel-in" ref={panelIn}>
                <div className="rls-pc-quien">
                  <span className="rls-caras">{r.gente.slice(0, 3).map((g) => <Cara liga={F.liga} key={g.k} g={g} cls="rls-cara" />)}</span>
                  <div>
                    {r.gente.slice(0, 2).map((g) => (
                      <span key={g.k} className="rls-pc-fila">
                        <a className="rls-pc-n" href={perfilDe(g)}><b>{nombre(g)}</b><Bandera cc={g.cc} cls="rls-flag" /><small>{puestoDe(g)}</small></a>
                        {sigueble(g) ? <button type="button" className={'rls-seguir' + (F.loSigo(g) ? ' on' : '')} aria-pressed={F.loSigo(g)} onClick={() => F.seguir(g)}>
                          {F.loSigo(g) ? 'Siguiendo' : 'Seguir'}</button> : null}
                      </span>
                    ))}
                  </div>
                </div>
                <p className="rls-pc-t">{r.t || nombres}</p>
                <p className="rls-canal">{r.canal}{esClip && r.seg ? ' · ' + mmss(r.seg) : null}{r.hoy ? <em className="rls-hoy">La Liga · hoy · {quedan(r.vence)}</em> : deLaLiga(r) ? <em>De la Liga</em> : dePlaza(r) ? <em>Del under</em> : null}</p>
                <div className="rls-pc-acc">
                  <button type="button" className={'rls-ac' + (F.ardido ? ' ardido' : '')} aria-pressed={F.ardido} title="Tecla F" onClick={F.darFuego}>
                    <Ico n="fuego" lleno={F.ardido} t={24} /><span>Fuego</span></button>
                  {esClip ? (
                    <button type="button" className="rls-ac" onClick={F.soltarClip}><Ico n="arriba" t={22} /><span>Al short</span></button>
                  ) : (
                    <button type="button" className="rls-ac" aria-pressed={F.guardado} onClick={() => { if (F.guardar()) avisa('Guardado: lo encuentras en «Guardados»'); }}>
                      <Ico n="guardar" lleno={F.guardado} t={22} /><span>{F.guardado ? 'Guardado' : 'Guardar'}</span></button>
                  )}
                  <button type="button" className={'rls-ac' + (yt.mudo ? ' sonar' : '')} title="Tecla M" onClick={() => yt.sonido(yt.mudo)}>
                    <Ico n={yt.mudo ? 'mudo' : 'sonido'} t={22} /><span>{yt.mudo ? 'Sonido' : 'Silenciar'}</span></button>
                  <button type="button" className={'rls-ac' + (copiado ? ' ok' : '')} onClick={async () => { try { await navigator.clipboard.writeText(link); setCopiado(true); } catch (e) { /* sin portapapeles */ } }}>
                    <Ico n={copiado ? 'listo' : 'copiar'} t={20} /><span>{copiado ? 'Copiado' : 'Link'}</span></button>
                </div>
                <div className={'rls-pc-acc2' + (esClip ? ' dos' : '')}>
                  <button type="button" className="rls-btc" onClick={() => {
                    if (batalla) { if (yt.activo) yt.pausa(); abrirVideo({ vid: batalla, tit: nombres, link: 'https://www.youtube.com/watch?v=' + batalla }); } else location.hash = perfilDe(r.gente[0]);
                  }}><Ico n="batalla" t={18} />{batalla ? 'Batalla' : esClip ? 'Su perfil' : 'Batallas'}</button>
                  {r.propio ? null : <a className="rls-btc" href={esClip ? link : 'https://www.youtube.com/shorts/' + r.vid} target="_blank" rel="noopener noreferrer"><Ico n="yt" t={18} />YouTube</a>}
                  {esClip ? null : (
                    <button type="button" className="rls-btc" onClick={() => {
                      const canal = r.canal; const desdeI = F.i;
                      F.menos(canal); F.siguiente();
                      avisa('Vas a ver menos de ' + canal, () => { F.nomenos(canal); F.ir(desdeI); });
                    }}><Ico n="no" t={18} />Menos</button>
                  )}
                </div>
                {!esClip && r.gente.length >= 2 ? <Voto r={r} clase="pc" /> : null}
                <div className="rls-pc-mas">
                  <div className="sec-t"><h2>Lo que sigue</h2></div>
                  <div>
                    {masReels.map((x, j) => (
                      <button key={x.vid} type="button" onClick={() => F.ir(F.i + j + 1)} aria-label={x.gente.map(nombre).join(' vs ')}>
                        <Poster vid={x.vid} cls="rls-mini" /><span>{x.gente.map(nombre).join(' vs ')}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <p className="rls-atajos" aria-hidden="true"><kbd><Ico n="arriba" t={14} /></kbd><kbd><Ico n="abajo" t={14} /></kbd> pasar <kbd>Espacio</kbd> pausa <kbd><Ico n="izq" t={14} /></kbd><kbd><Ico n="der" t={14} /></kbd> 5 s <kbd>M</kbd> sonido <kbd>F</kbd> fuego</p>
              </div>
            </aside>}
          </div>
        </div>
      </div>
      <p className="rls-sr" aria-live="polite">{esClip ? 'Video: ' + (k.t || nombres) + ', ' + mmss(r.seg) : F.fin ? 'Viste todo lo nuevo' : 'Reel ' + (F.i + 1) + ' de ' + F.lista.length + ': ' + nombres}</p>
      {aviso ? (
        <div className="rls-aviso pc" role="status"><span>{aviso.txt}</span>
          {aviso.deshacer ? <button type="button" onClick={() => { aviso.deshacer(); setAviso(null); }}>Deshacer</button> : null}</div>
      ) : null}
    </section>
  );
}

function useCompu() {
  const q = '(min-width: 900px)';
  const [pc, setPc] = useState(() => !!(window.matchMedia && window.matchMedia(q).matches));
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const m = window.matchMedia(q);
    const f = () => setPc(m.matches);
    m.addEventListener ? m.addEventListener('change', f) : m.addListener(f);
    return () => (m.removeEventListener ? m.removeEventListener('change', f) : m.removeListener(f));
  }, []);
  return pc;
}

export function Reels({ liga, inicio = '' }) {
  const F = useFeed(liga, inicio);
  const pc = useCompu();
  if (F.mal) return <section className="rls-pc"><p className="rls-nada">No pude bajar los reels. <button type="button" className="rls-btc" onClick={F.reintentar}>Reintentar</button></p></section>;
  if (!F.X) return <section className="rls-pc"><p className="rls-nada">Cargando los reels…</p></section>;
  return pc ? <ReelsPc F={F} /> : <ReelsCel F={F} />;
}
