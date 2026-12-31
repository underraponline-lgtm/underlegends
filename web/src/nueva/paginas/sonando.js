// 🎧 LO QUE SUENA: un solo reproductor para todas las batallas grabadas, en cualquier página.
//
// (31/12/2026, Dlx: «mejora bastante el reproductor… que se pueda adelantar, se pueda mover, con funciones que casi todos los reproductores
// tienen».) Acá está lo que hace; cómo se ve está en `reproductor.jsx`. Adelanta y atrasa, cambia la velocidad y el volumen (y se acuerda),
// sigue donde quedaste, pasa sola a la siguiente, y se maneja con el teclado, los audífonos y la pantalla bloqueada.
//
// ⚠️ Lo que cambia poco (qué suena) y lo que cambia cuatro veces por segundo (por dónde va) se avisan por separado: así el avance no redibuja la página.
// ⚠️ Sin WebAudio: con él un iPhone en silencio se queda mudo.
import { useEffect, useState } from 'react';
import { sumarUso } from '../../toques.js';
import { contarMinutos } from '../medir.js';

const lee = (k, v) => { try { return { ...v, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch (e) { return v; } };
const guarda = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } };
const GUSTO = 'lg:oir', IBAS = 'lg:oir-ibas';
const g0 = lee(GUSTO, { vel: 1, vol: 1 });

const P = { au: null, ll: '', titulo: '', xs: [], i: -1, on: false, carga: false, mal: false, t: 0, desde: 0, volvio: 0, vel: g0.vel, vol: g0.vol, mudo: false, grande: false };
// la velocidad que elegiste en otro dispositivo (sync_cuenta.js). Si algo está sonando, no se le cambia encima
if (typeof window !== 'undefined') window.addEventListener('lg:ui', (e) => { if (!P.on && Array.isArray(e.detail) && e.detail.includes(GUSTO)) P.vel = lee(GUSTO, { vel: 1 }).vel; });
const oyeE = new Set(), oyeT = new Set();
const avisa = () => oyeE.forEach((f) => f());
const avanza = () => oyeT.forEach((f) => f());
/** Cuánto dura lo que se oye: un adelanto dura lo suyo, no la batalla */
export const largoDe = (y) => (y ? (y.previa ? y.durp : y.dur) || 0 : 0);

// ── por dónde ibas: sólo en las que oyes enteras, y las últimas treinta
const MINIMO = 15; // segundos: antes de eso, empezar de nuevo no molesta
const clave = (y) => (y && !y.previa ? y.ev + '-' + y.k : '');
let guardo = 0;
/** Anota que `k` (una batalla o un video) quedó en el segundo `t` de `d`. Al principio o al final no hay nada que recordar */
export function anotaIbas(k, t, d) {
  const M = lee(IBAS, {});
  if (t > MINIMO && (!d || t < d - 10)) M[k] = [Math.round(t), Date.now()]; else if (M[k]) delete M[k]; else return;
  guarda(IBAS, Object.fromEntries(Object.entries(M).sort((a, b) => b[1][1] - a[1][1]).slice(0, 30)));
}
/** El segundo en que quedó, o 0 */
export const ibasEn = (k) => { const x = k && lee(IBAS, {})[k]; return (x && x[0]) || 0; };
const anotaIba = (t) => { const y = P.xs[P.i], k = clave(y); if (k) anotaIbas(k, t, largoDe(y)); };
const ibaEn = (y) => ibasEn(clave(y));

// ── la pantalla bloqueada, los audífonos y las teclas de música del teclado
const MANDA = { play: () => { if (!P.on) alternar(); }, pause: () => { if (P.on) alternar(); }, previoustrack: () => anterior(), nexttrack: () => mover(1), seekbackward: (e) => brinca(-((e && e.seekOffset) || 10)), seekforward: (e) => brinca((e && e.seekOffset) || 10), seekto: (e) => saltar(e.seekTime) };
function afuera() {
  const m = typeof navigator !== 'undefined' && navigator.mediaSession, y = P.xs[P.i];
  if (!m || typeof MediaMetadata === 'undefined') return;
  try {
    m.metadata = y ? new MediaMetadata({ title: (y.nombres || []).join(' vs ') || 'Batalla', artist: P.titulo || 'Under Legends', album: 'Under Legends', artwork: [{ src: location.origin + '/ul-192.png', sizes: '192x192', type: 'image/png' }] }) : null;
    m.playbackState = y ? (P.on ? 'playing' : 'paused') : 'none';
  } catch (e) { /* sin esa pantalla */ }
  Object.keys(MANDA).forEach((k) => { try { m.setActionHandler(k, !y || (k === 'nexttrack' && P.i >= P.xs.length - 1) ? null : (e) => { sumarUso('grabaciones', 'con los audífonos o la pantalla'); MANDA[k](e); }); } catch (e) { /* ese botón no existe acá */ } });
}
function afueraVa() {
  const m = typeof navigator !== 'undefined' && navigator.mediaSession, a = P.au;
  if (m && m.setPositionState && a && a.duration > 0 && a.duration !== Infinity) try { m.setPositionState({ duration: a.duration, playbackRate: a.playbackRate || 1, position: Math.min(a.currentTime, a.duration) }); } catch (e) { /* sin barra afuera */ }
}

const y0 = () => { const y = P.xs[P.i]; return !!(y && y.previa); };
function audio() {
  if (P.au || typeof Audio === 'undefined') return P.au;
  const a = new Audio();
  a.preload = 'none';
  a.addEventListener('play', () => { P.on = true; P.carga = a.readyState < 3; P.mal = false; avisa(); afuera(); });
  a.addEventListener('playing', () => { if (P.carga) { P.carga = false; avisa(); } afueraVa(); });
  a.addEventListener('waiting', () => { if (P.on && !P.carga) { P.carga = true; avisa(); } });
  a.addEventListener('pause', () => { P.on = false; P.carga = false; anotaIba(a.currentTime); avisa(); afuera(); });
  a.addEventListener('timeupdate', () => {
    P.t = a.currentTime; avanza();
    if (Date.now() - guardo > 5000 && P.on) { guardo = Date.now(); anotaIba(P.t); }
  });
  a.addEventListener('progress', avanza);
  a.addEventListener('ended', () => { anotaIba(0); if (P.i < P.xs.length - 1) pon(P.i + 1); else callar(); });
  a.addEventListener('error', () => { if (P.ll) { P.carga = false; P.on = false; P.mal = true; avisa(); } });
  P.au = a;
  // 🎧 cuánto se escuchan las batallas grabadas (Números → La radio y lo grabado)
  contarMinutos('grabaciones', () => (P.on && !P.carga && !P.mudo ? (y0() ? 'adelanto' : 'batallas') : ''));
  return a;
}
function pon(i, desde = 0) {
  const a = audio(), y = P.xs[i];
  if (!a || !y) return;
  const iba = desde ? 0 : ibaEn(y), va = desde || iba;
  P.i = i; P.t = va; P.carga = true; P.mal = false; P.desde = desde; P.volvio = iba;
  a.src = y.url;
  // al cambiar de audio el navegador vuelve a la velocidad normal
  a.defaultPlaybackRate = P.vel; a.playbackRate = P.vel; a.volume = P.vol; a.muted = P.mudo;
  // un link a un momento, o donde quedaste: recién con los datos del audio se puede saltar. Si ya suena otra, no
  if (va) a.addEventListener('loadedmetadata', () => { if (P.i === i && P.desde === desde && (!a.duration || va < a.duration)) a.currentTime = va; }, { once: true });
  const p = a.play();
  if (p && p.catch) p.catch(() => { P.carga = false; avisa(); });
  avisa(); avanza(); afuera();
}
/** Suena esa batalla (`k`) de ese evento; si ya es la que suena, pausa o sigue. Sin `k`, la primera. `desde`: el segundo */
export function tocar(ll, titulo, xs, k, desde) {
  const a = audio();
  if (!a || !xs.length) return;
  const i = k == null ? (String(P.ll) === String(ll) && P.i >= 0 ? P.i : 0) : xs.findIndex((y) => String(y.k) === String(k));
  if (i < 0) return;
  if (String(P.ll) === String(ll) && P.i === i && a.src) { alternar(); return; }
  if (P.on) anotaIba(a.currentTime);
  P.ll = String(ll); P.titulo = titulo; P.xs = xs;
  pon(i, desde);
}
export function mover(n) { if (!P.xs[P.i + n]) return; if (P.au) anotaIba(P.au.currentTime); pon(P.i + n); }
/** Como en todos: pasados unos segundos vuelve al principio, y si recién empieza, va a la anterior */
export function anterior() { if (P.t > 4 || P.i <= 0) saltar(0); else mover(-1); }
export function alternar() {
  const a = P.au;
  if (!a || !P.ll) return;
  if (P.mal) { pon(P.i, P.t > 1 ? P.t : 0); return; }
  if (a.paused) a.play().catch(() => {}); else a.pause();
}
export function callar() {
  const a = P.au;
  if (a) { if (P.on) anotaIba(a.currentTime); a.pause(); a.removeAttribute('src'); }
  Object.assign(P, { ll: '', xs: [], i: -1, on: false, carga: false, mal: false, t: 0, desde: 0, volvio: 0, grande: false });
  avisa(); afuera();
}
/** Por dónde va, para «Compartir este momento» */
export const segundo = () => Math.floor(P.t || 0);
export function saltar(seg) {
  const a = P.au;
  if (!a || !P.ll || !(seg >= 0 || seg < 0)) return;
  // lo que dura de verdad ese audio, si ya se sabe: pedirle más al navegador es saltar a la batalla siguiente
  const d = Math.min(largoDe(P.xs[P.i]) || Infinity, a.duration > 0 ? a.duration : Infinity);
  P.t = Math.max(0, d < Infinity ? Math.min(seg, d - 0.5) : seg); P.volvio = 0;
  a.currentTime = P.t;
  avanza(); afueraVa();
}
export const brinca = (s) => saltar((P.t || 0) + s);
//: las velocidades, en el orden en que las cambia el botón
const VELS = [1, 1.25, 1.5, 2, 0.75];
export function masRapido() {
  P.vel = VELS[(VELS.indexOf(P.vel) + 1) % VELS.length] || 1;
  if (P.au) { P.au.defaultPlaybackRate = P.vel; P.au.playbackRate = P.vel; }
  guarda(GUSTO, { vel: P.vel, vol: P.vol }); avisa(); afueraVa();
}
export function volumen(v) {
  P.vol = Math.max(0, Math.min(1, v)); P.mudo = !P.vol;
  if (!P.vol) P.vol = 0;
  if (P.au) { P.au.volume = P.vol; P.au.muted = P.mudo; }
  guarda(GUSTO, { vel: P.vel, vol: P.vol || 1 }); avisa();
}
export function silencio() { P.mudo = !P.mudo; if (!P.mudo && !P.vol) P.vol = 1; if (P.au) { P.au.muted = P.mudo; P.au.volume = P.vol; } avisa(); }
export function agrandar(v) { P.grande = !!v && !!P.ll; avisa(); }

/** Las teclas de siempre: espacio o K, las flechas (5 segundos), J y L (10), M, N y P. No le quita el teclado a quien está escribiendo ni a otro control */
export function teclas(e) {
  if (!P.ll || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
  const n = (e.composedPath && e.composedPath()[0]) || e.target, en = n && n.closest ? n : null;
  if (en && (en.isContentEditable || en.closest('input:not([type=range]),textarea,select'))) return;
  const mio = en && en.closest('.ev-ra,.rp-g,.lv-ct,.ev-esc'), suelto = !en || en === document.body || en === document.documentElement || mio;
  const k = e.key.toLowerCase(), boton = en && en.closest('button,a,[role=button]');
  const f = { ' ': boton ? null : alternar, k: alternar, arrowleft: () => brinca(-5), arrowright: () => brinca(5), j: () => brinca(-10), l: () => brinca(10), m: silencio, n: () => mover(1), p: anterior }[k];
  if (!f || ((k === ' ' || k.startsWith('arrow')) && !suelto) || (k.startsWith('arrow') && en && en.matches('input[type=range]'))) return;
  e.preventDefault(); f(); sumarUso('grabaciones', 'con el teclado');
}

/** Qué suena: `{ll, titulo, xs, i, on, carga, mal, y, …}` (se redibuja sólo cuando cambia) */
export function useSonando() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((n) => n + 1); oyeE.add(f); return () => { oyeE.delete(f); }; }, []);
  return { ll: P.ll, titulo: P.titulo, xs: P.xs, i: P.i, on: P.on, carga: P.carga, mal: P.mal, desde: P.desde, volvio: P.volvio, vel: P.vel, vol: P.mudo ? 0 : P.vol, mudo: P.mudo, grande: P.grande, y: P.xs[P.i] || null };
}
/** Los segundos por los que va lo que suena (se redibuja con el avance: sólo en piezas chicas) */
export function useAvance() {
  const [t, set] = useState(P.t);
  useEffect(() => { const f = () => set(P.t); f(); oyeT.add(f); return () => { oyeT.delete(f); }; }, []);
  return t;
}
/** Hasta qué segundo ya bajó, seguido desde donde va */
export function bajado() {
  const a = P.au;
  if (a && a.src) for (let i = 0; i < a.buffered.length; i += 1) if (a.buffered.start(i) <= P.t + 0.5 && a.buffered.end(i) >= P.t) return a.buffered.end(i);
  return 0;
}
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => { if (P.on && P.au) anotaIba(P.au.currentTime); });
