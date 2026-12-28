// 🎬 EL VIDEO DE «EN PANTALLA» (la portada de Videos), con los tiempos de la maqueta: el primero espera 10 segundos con la
// radio de fondo; ahí arranca, y la radio baja mientras él sube. Cada uno dura 20 segundos y el que sigue arranca solo.
// ⚠️ Es el reproductor de YouTube: arranca mudo (el navegador no deja otra cosa hasta el primer toque), hay uno solo y nada
// se dibuja encima. Si lo pausas adentro del reproductor, se queda en ése.
// ⚠️ La radio sabe que suena por `[data-suena]` (radio.jsx): lo lleva la caja y no el marco, así entre un video y el que
// sigue la radio no se asoma.
import { useEffect, useRef, useState } from 'react';
import { ajx, videosSolos } from '../ajustes_nueva.js';
import { quieto } from './videos_datos.jsx';

const YT = 'https://www.youtube-nocookie.com';
export const ESPERA = 10000, DURA = 20000;
/** Desde qué segundo: pasada la presentación, y nunca tan tarde que no entren los 20 */
const desde = (x) => (x.seg > 60 ? Math.min(90, Math.floor(x.seg * 0.2)) : 0);
const marcoDe = (x) => YT + '/embed/' + encodeURIComponent(x.i) + '?enablejsapi=1&autoplay=1&mute=1&controls=0&playsinline=1&rel=0&iv_load_policy=3&start=' + desde(x) + '&origin=' + encodeURIComponent(location.origin);
const tocado = () => { const u = typeof navigator !== 'undefined' && navigator.userActivation; return !!(u && u.hasBeenActive); };

/** `x`: el que está en pantalla · `tapado`: hay una ventana abierta · `sigue`: pasar al otro. Da lo que se dibuja */
export function usePantalla({ x, caja, tapado, sigue }) {
  const [solo] = useState(() => !quieto() && videosSolos());
  const [ve, setVe] = useState(false);       // se ve la portada
  const [corre, setCorre] = useState('');    // la dirección del marco, fija mientras viva (cambiarla lo recarga); vacía: no hay marco
  const [ok, setOk] = useState('');          // el que ya se está viendo
  const [so, setSo] = useState(false);       // con sonido
  const marco = useRef(null), ya = useRef(false), no = useRef(!!ajx().callado), cargado = useRef(''), sube = useRef(0), mudoA = useRef(0);
  const pasa = useRef(sigue);
  pasa.current = sigue;
  const act = useRef(x);
  act.current = x;
  const manda = (func, args = []) => { const w = marco.current && marco.current.contentWindow; if (w) w.postMessage(JSON.stringify({ event: 'command', func, args, id: 'vdsc', channel: 'widget' }), YT); };

  // ¿se ve? con más de cuatro décimas alcanza
  useEffect(() => {
    if (!solo || !caja.current) return undefined;
    let dentro = false;
    const mira = () => setVe(dentro && !document.hidden);
    const o = new IntersectionObserver((e) => { dentro = e[e.length - 1].intersectionRatio > 0.4; mira(); }, { threshold: [0, 0.4, 0.8] });
    o.observe(caja.current);
    document.addEventListener('visibilitychange', mira);
    return () => { o.disconnect(); document.removeEventListener('visibilitychange', mira); };
  }, [solo, caja]);

  const vivo = solo && ve && !tapado;
  // la espera del primero; si ya había arrancado, vuelve en el acto. Tapado o fuera de la vista, el marco se va
  useEffect(() => {
    if (!vivo) { setCorre(''); setOk(''); cargado.current = ''; clearInterval(sube.current); return undefined; }
    const t = setTimeout(() => { ya.current = true; cargado.current = act.current.i; setCorre(marcoDe(act.current)); }, ya.current ? 0 : ESPERA);
    return () => clearTimeout(t);
  }, [vivo]);
  // cambió el que está en pantalla: el mismo marco carga el otro (así no pierde el sonido)
  useEffect(() => {
    if (!corre || cargado.current === x.i) return;
    cargado.current = x.i; setOk('');
    manda('loadVideoById', [{ videoId: x.i, startSeconds: desde(x) }]);
  }, [corre, x]);
  // 20 segundos desde que se ve. Uno que no se deja ver fuera de YouTube (los de FMS) no arranca ni avisa: a los 9, el otro
  useEffect(() => {
    if (!corre) return undefined;
    const t = setTimeout(() => pasa.current(), ok ? DURA : 9000);
    return () => clearTimeout(t);
  }, [corre, ok, x.i]);

  const suena = () => {
    if (!marco.current) return;
    setSo(true);
    clearInterval(sube.current);
    let v = 4;
    manda('setVolume', [v]); manda('unMute'); mudoA.current = Date.now();
    sube.current = setInterval(() => { v = Math.min(80, v + 8); manda('setVolume', [v]); if (v >= 80) clearInterval(sube.current); }, 150);
  };
  const calla = () => { clearInterval(sube.current); manda('mute'); setSo(false); };
  const entra = useRef(suena);
  entra.current = suena;
  useEffect(() => {
    if (!corre) { setSo(false); return undefined; }
    const oye = (e) => {
      if (e.origin !== YT || !marco.current || e.source !== marco.current.contentWindow) return;
      let d = null;
      try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (err) { return; }
      if (!d) return;
      const st = d.event === 'onStateChange' ? d.info : d.event === 'infoDelivery' && d.info && typeof d.info.playerState === 'number' ? d.info.playerState : null;
      if (st === 1) { setOk(cargado.current); if (!no.current && tocado()) entra.current(); }
      // el iPhone para el video cuando se le pone sonido sin tocarlo: vuelve mudo y no se insiste
      if (st === 2 && mudoA.current && Date.now() - mudoA.current < 1500) { mudoA.current = 0; no.current = true; manda('mute'); manda('playVideo'); setSo(false); }
      if (st === 0) pasa.current();
    };
    window.addEventListener('message', oye);
    return () => window.removeEventListener('message', oye);
  }, [corre]);
  // con el primer toque en la página entra el sonido del que ya estaba corriendo
  useEffect(() => {
    if (!ok || so) return undefined;
    const f = (e) => { const p = e.composedPath ? e.composedPath()[0] : e.target; if (!no.current && !(p && p.closest && p.closest('.vd-so'))) setTimeout(() => entra.current(), 120); };
    window.addEventListener('pointerup', f);
    return () => window.removeEventListener('pointerup', f);
  }, [ok, so]);
  useEffect(() => () => clearInterval(sube.current), []);

  return {
    src: corre, marco, so, ok: !!ok && ok === x.i, solo,
    alCargar: () => { const w = marco.current && marco.current.contentWindow; if (w) w.postMessage(JSON.stringify({ event: 'listening', id: 'vdsc', channel: 'widget' }), YT); },
    cambia: () => { if (so) { no.current = true; calla(); } else { no.current = false; suena(); } },
  };
}
