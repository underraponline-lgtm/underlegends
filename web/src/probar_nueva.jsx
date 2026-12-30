// 🔎 LA VUELTA A LA PÁGINA NUEVA (27/12/2026), para quien la prueba y tocó «Ver la de hoy» (web/src/nueva/probando.jsx), y desde el 28/12 la
// primera entrada: la puerta se sabe con la página ya abierta, y hacían falta dos recargas (`__lgRecien`, web/src/racha.js). Sólo sale en esa
// pestaña y con la puerta abierta para esa cuenta (`lg:nueva`, web/src/racha.js); al resto no se le dibuja nada.
import { useEffect, useState } from 'react';
import { usarCss } from './css.js';

// abajo y no arriba (30/12/2026): arriba tapaba las historias. Con la invitación puesta (`.prb.inv`) no sale, que ya lleva ahí; con la tarea, arriba
const CSS = `.prn{position:fixed;z-index:25;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 90px);translate:-50% 0;min-height:48px;padding:0 20px;
border:2px solid #111;border-radius:0;background:#ffd84d;color:#111;font:800 16px/1 inherit;font-family:inherit;white-space:nowrap;cursor:pointer}
@media(min-width:900px){.prn{bottom:24px}}.app:has(.aviso-version) .prn{bottom:calc(env(safe-area-inset-bottom,0px) + 158px)}.prb.inv~.prn,.app:has(.pfl) .prn{display:none}.prb~.prn{bottom:auto;top:calc(env(safe-area-inset-top,0px) + 74px)}
.prn:active{scale:.97}.prn:focus-visible{outline:3px solid #111;outline-offset:3px}`;

const W = typeof window !== 'undefined' ? window : {};

function puede(dc) {
  try {
    if (!dc || W.__lgTodos || W.__lgCual === 'nueva' || !(W.__lgRecien || sessionStorage.getItem('lg:nueva-no'))) return false;
    // la página nueva todavía no está en inglés
    if (document.documentElement.classList.contains('lg-en')) return false;
    const m = JSON.parse(localStorage.getItem('lg:nueva') || 'null');
    return !!m && String(m.id) === String(JSON.parse(localStorage.getItem('lg:dc') || '{}').id);
  } catch (e) { return false; }
}

/** Pasar a la página nueva. `al`: a qué ruta; sin ella, la misma en la que está */
export function irALaNueva(al) {
  try { sessionStorage.removeItem('lg:nueva-no'); } catch (e) { /* sin almacenamiento */ }
  if (al) { W.location.assign(al); return; }
  // sin el `?nueva=0` de la dirección, que volvería a sacarla
  const u = new URL(W.location.href); u.searchParams.delete('nueva');
  W.history.replaceState(null, '', u.pathname + u.search + u.hash);
  W.location.reload();
}

export function ProbarLaNueva({ dc }) {
  const [, otra] = useState(0);
  useEffect(() => {
    const f = () => otra((n) => n + 1);
    W.addEventListener('lg:racha', f);
    return () => W.removeEventListener('lg:racha', f);
  }, []);
  // el Dashboard y Mods son los de hoy: ahí el botón no llevaría a ningún lado
  if (/^\/(freestyle-rap\/)?(dashboard|mods)/i.test(W.location ? W.location.pathname : '') || !puede(dc)) return null;
  // 🔴 al dibujarse y no al importarse: este archivo va en el paquete principal, que corre antes de que exista la página, y el estilo se
  // perdía (28/12/2026: el botón quedaba sin forma, al final de todo)
  usarCss('probar-nueva', CSS);
  return (
    <button type="button" className="prn" onClick={() => irALaNueva()}>Probar la página nueva</button>
  );
}
