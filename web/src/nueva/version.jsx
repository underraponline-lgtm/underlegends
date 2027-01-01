// 🆕 «HAY UNA VERSIÓN NUEVA», en la página nueva. La cuenta es la de siempre (`useVersion()` de ../novedad.jsx: qué versión hay,
// cuál viste, recargar sola al volver); aquí va su forma: una cinta de papel abajo, al centro (en el celular, arriba), que no tapa los botones flotantes
// ni mueve la página. Una vez por versión, y nunca encima de un video (las reglas de YouTube).
import { esQuieta } from './rutas.js';
import { useEffect, useState } from 'react';
import { usarCss } from '../css.js';
import { hayQueRecargar, leerVista, limpio, guardarVista, recargarVersion, useVersion } from '../novedad.jsx';
import { nuevaQue, quienMira } from '../liga.js';

const CSS = `.nvv{position:fixed;z-index:58;left:50%;bottom:calc(24px + var(--sb,0px));translate:-50% 0;width:max-content;max-width:min(560px,calc(100vw - 28px));display:flex;align-items:center;gap:6px 18px;padding:12px 10px 12px 22px;background:var(--c);color:#0b0b0c;box-shadow:7px 8px 0 rgba(3,3,4,.75);rotate:-.5deg;animation:nvv .3s var(--sale)}
@keyframes nvv{from{opacity:0;translate:-50% 26px}}
@keyframes nvv2{from{opacity:0;translate:-50% -26px}}
.nvv p{flex:1;min-width:0;margin:0;font-size:17px;line-height:1.3;font-weight:600}
.nvv p b{display:block;font-weight:900;font-size:19px}
.nvv .va{flex:none;min-height:48px;padding:0 18px;border:0;background:var(--m);color:#fff;font:inherit;font-weight:900;font-size:18px;cursor:pointer;text-decoration:none;display:grid;place-items:center}
.nvv .x{flex:none;width:44px;height:48px;border:0;background:none;color:#0b0b0c;display:grid;place-items:center;cursor:pointer}
/* en el celular, arriba: abajo tapaba la radio, los premios y ULAYA (29/12/2026) */
@media(max-width:740px){.nvv{bottom:auto;top:calc(74px + env(safe-area-inset-top,0px));animation-name:nvv2;width:calc(100vw - 28px);padding-left:16px;gap:6px 10px}.nvv p b{font-size:18px}.nvv p{font-size:16px}.nvv .va{padding:0 14px;font-size:17px}.nv:has(.avw) .nvv{top:calc(196px + env(safe-area-inset-top,0px))}}
@media(prefers-reduced-motion:reduce){.nvv{animation:none}}
.calma .nvv{animation:none}`;

export default function Version({ ruta, ir }) {
  usarCss('n-version', CSS);
  const c = useVersion();
  const [cerrada, setCerrada] = useState('');
  const [va, setVa] = useState(false);
  const vista = leerVista(), recargar = !!c && hayQueRecargar(c);
  // 🪟 el Lobby ya tiene su ventana del día: ahí sólo sale si hay que recargar; lo que cambió, en la página que abra después
  const sale = !!c && !esQuieta(ruta) && !['videos', 'reels'].includes(ruta.pagina) && cerrada !== c.version
    && !(vista && !nuevaQue(c.version, vista)) && (recargar || (!!vista && (ruta.pagina || 'lobby') !== 'lobby'));
  // 👋 quien entra por primera vez no vio la de antes: «La página se actualizó» no le dice nada y le tapaba el título (31/12/2026).
  // La de hoy queda como vista, y la próxima sí se le cuenta. Con cuenta se espera a la que traiga de su otro aparato
  const primera = c && !vista && !recargar && !quienMira().dc ? c.version : '';
  useEffect(() => { if (primera) guardarVista(primera); }, [primera]);
  // en el celular va arriba, sobre las pestañas de la sección: lo que sólo cuenta algo se va solo a los 8 s (sigue en el
  // Changelog). El de recargar se queda: sin eso la página puede estar vieja
  const solo = sale && !recargar ? c.version : '';
  useEffect(() => {
    if (!solo) return undefined;
    const t = setTimeout(() => { guardarVista(solo); setCerrada(solo); }, 8000);
    return () => clearTimeout(t);
  }, [solo]);
  if (!sale) return null;
  const cerrar = () => { guardarVista(c.version); setCerrada(c.version); };
  return (
    <aside className="nvv" role="status">
      <p><b>{recargar ? 'Hay una versión nueva' : 'La página se actualizó'}</b>{limpio(c.titulo)}</p>
      {recargar ? <button type="button" className="va" disabled={va} onClick={() => { setVa(true); guardarVista(c.version); recargarVersion(c); }}>{va ? 'Va' : 'Recargar'}</button>
        : <button type="button" className="va" onClick={() => { cerrar(); ir('cambios'); }}>Ver</button>}
      <button type="button" className="x" aria-label="Cerrar" onClick={cerrar}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg></button>
    </aside>
  );
}
