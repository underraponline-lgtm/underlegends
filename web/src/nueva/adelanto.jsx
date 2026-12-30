// ⏩ LAS HISTORIAS, LISTAS ANTES DE TOCARLAS.
//
// Dlx, 30/12/2026: «que la pantalla de carga no sea sólo decoración… que las historias estén listas para verse al instante. No todas: entre
// más historias veas, más se descargan para ver más. Si llevamos 3, que bajen 5; si vemos 10, que bajen 10. Pero que haya un tope».
//
// Desde que se arma el Lobby —con la pantalla de carga puesta— bajan las primeras que no viste, de a una y con prioridad baja: nunca
// alargan la carga. La que toca se dibuja escondida un momento para saber qué imágenes usa (cartas, fotos, afiches, su escena) y se va.
// El beat (medio mega) espera a que la página ya se vea.
//
// ⚠️ PRECAUCIONES: con «ahorro de datos» o 2G no baja nada; con 3G o poca memoria, tres y sin beats; con la pestaña escondida, espera; y
// lo que ya bajó no se pide otra vez.
import { useEffect, useRef, useState } from 'react';
import { HistoriaCtx } from '../historia_ctx.js';
import { precargar } from '../beats.js';
import { cargando, libre, noLibre } from './partes.jsx';

const HECHAS = new Set(), BAJADAS = new Map(), QUIETA = { activa: false, onFoco: null };
const N = typeof navigator !== 'undefined' ? navigator : {};

/** Hasta cuántas se puede adelantar en este equipo y con esta conexión */
function tope() {
  const c = N.connection || {};
  if (c.saveData || /2g/.test(c.effectiveType || '')) return 0;
  return c.effectiveType === '3g' || (N.deviceMemory || 8) <= 2 ? 3 : 10;
}
/** Cuántas van listas, según cuántas llevas vistas en esta visita */
export const cuantas = (vio) => Math.min(tope(), vio >= 10 ? 10 : vio >= 3 ? 5 : 3);

function baja(u, cruza) {
  if (!u || /^(data|blob):/.test(u)) return Promise.resolve();
  if (!BAJADAS.has(u)) {
    // la imagen queda guardada mientras es de las últimas 60: así al abrir sale de la memoria
    if (BAJADAS.size > 60) BAJADAS.delete(BAJADAS.keys().next().value);
    const im = new Image();
    if (cruza) im.crossOrigin = cruza;
    im.decoding = 'async';
    if ('fetchPriority' in im) im.fetchPriority = 'low';
    const p = new Promise((si) => { im.onload = si; im.onerror = si; setTimeout(si, 9000); });
    im.src = u;
    BAJADAS.set(u, { im, p });
  }
  return BAJADAS.get(u).p;
}

/** `L`: las que siguen, en el orden en que se van a ver: `{id, fotos, cuerpo, beat, circulo}`. `vio`: cuántas viste ya */
export function Adelanto({ L, vio }) {
  const caja = useRef(null), [, otra] = useState(0);
  const cerca = L.slice(0, cuantas(vio)), sig = cerca.find((x) => !HECHAS.has(x.id)), id = sig ? sig.id : '';
  useEffect(() => {
    if (!id) return undefined;
    let vivo = true, t = 0;
    const va = () => {
      const c = caja.current, U = new Map(sig.fotos.map((u) => [u, '']));
      if (!vivo || !c) return;
      c.querySelectorAll('img').forEach((im) => U.set(im.currentSrc || im.src, im.crossOrigin || ''));
      c.querySelectorAll('[style*="url("]').forEach((e) => { const m = /url\(["']?(.+?)["']?\)/.exec(e.style.backgroundImage); if (m) U.set(m[1], ''); });
      Promise.all([...U].map(([u, x]) => baja(u, x))).then(() => { HECHAS.add(id); if (vivo) otra((n) => n + 1); });
    };
    const espera = () => { if (!document.hidden) { document.removeEventListener('visibilitychange', espera); t = libre(va); } };
    document.addEventListener('visibilitychange', espera);
    espera();
    return () => { vivo = false; noLibre(t); document.removeEventListener('visibilitychange', espera); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  // 🎧 y el beat de la primera (o de las dos o tres que siguen, si ya vienes viendo): recién con la página a la vista
  const conB = tope() < 10 ? [] : cerca.filter((x) => x.beat).slice(0, vio >= 10 ? 3 : vio >= 3 ? 2 : 1), cualB = conB.map((x) => x.id).join('|');
  useEffect(() => {
    if (!cualB) return undefined;
    const t = setInterval(() => { if (cargando() || document.hidden) return; clearInterval(t); conB.forEach((x) => precargar(x.beat, x.circulo)); }, 1200);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cualB]);
  return sig ? <div hidden inert="" aria-hidden="true" ref={caja}><HistoriaCtx.Provider value={QUIETA}>{sig.cuerpo || null}</HistoriaCtx.Provider></div> : null;
}
