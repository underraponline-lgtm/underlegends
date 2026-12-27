// 🔎 LA VUELTA A LA PÁGINA NUEVA (27/12/2026), para quien la prueba y tocó «Ver la de hoy» (web/src/nueva/probando.jsx). Sólo sale en esa
// pestaña y con la puerta abierta para esa cuenta (`lg:nueva`, web/src/racha.js); al resto no se le dibuja nada.
import { usarCss } from './css.js';

usarCss('probar-nueva', `.prn{position:fixed;z-index:25;left:50%;top:calc(env(safe-area-inset-top,0px) + 74px);translate:-50% 0;min-height:48px;padding:0 20px;
border:2px solid #111;border-radius:0;background:#ffd84d;color:#111;font:800 16px/1 inherit;font-family:inherit;white-space:nowrap;cursor:pointer}
.prn:active{scale:.97}.prn:focus-visible{outline:3px solid #111;outline-offset:3px}`);

const W = typeof window !== 'undefined' ? window : {};

function puede(dc) {
  try {
    if (!dc || W.__lgTodos || !sessionStorage.getItem('lg:nueva-no')) return false;
    const m = JSON.parse(localStorage.getItem('lg:nueva') || 'null');
    return !!m && String(m.id) === String(JSON.parse(localStorage.getItem('lg:dc') || '{}').id);
  } catch (e) { return false; }
}

export function ProbarLaNueva({ dc }) {
  if (!puede(dc)) return null;
  return (
    <button type="button" className="prn" onClick={() => {
      try { sessionStorage.removeItem('lg:nueva-no'); } catch (e) { /* sin almacenamiento */ }
      // sin el `?nueva=0` de la dirección, que volvería a sacarla
      const u = new URL(W.location.href); u.searchParams.delete('nueva');
      W.history.replaceState(null, '', u.pathname + u.search + u.hash);
      W.location.reload();
    }}>Probar la página nueva</button>
  );
}
