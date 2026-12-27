// ⚔️ TU CRUCE AHORA MISMO: contra quién te toca en la llave en vivo. Lo dice el servidor (`cruce` de `/api/avisos/racha`,
// bot/mi_cruce.js) con las mismas reglas que la campana. Nada se averigua acá.
//   {ll, ev, sv, ronda, estado: 'te_toca' | 'sigues' | 'esperas' | 'pasaste', contra: [{n, k}]}   o `null`
import { useEffect, useState } from 'react';

const W = window;
const CADA = 30000, LENTO = 120000;

/** `R`: tu racha (`useRacha()`), de donde sale el primero. `enVivo`: tu evento ya empezó aunque todavía no haya cruce, y se
 *  pregunta más espaciado. Sin nada de eso no se pregunta; con la pestaña escondida, tampoco */
export function useCruce(R, enVivo) {
  const [c, setC] = useState(() => (R && R.cruce) || null);
  useEffect(() => { setC((R && R.cruce) || null); }, [R]);
  const hay = !!c, activo = !!R && (hay || enVivo);
  useEffect(() => {
    if (!activo) return undefined;
    let vivo = true, ultima = Date.now(), va = false;
    const cada = hay ? CADA : LENTO;
    const pedir = () => {
      if (va || document.hidden || Date.now() - ultima < cada - 500) return;
      va = true; ultima = Date.now();
      fetch('/api/avisos/racha', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"solo":"cruce"}' })
        .then((r) => (r.ok ? r.json() : null)).catch(() => null)
        // si no contestó se queda lo que se ve: un tropiezo no es «ya no te toca»
        .then((d) => { va = false; if (vivo && d && 'cruce' in d) setC(d.cruce || null); });
    };
    const reloj = setInterval(pedir, cada);
    document.addEventListener('visibilitychange', pedir);
    W.addEventListener('focus', pedir);
    return () => { vivo = false; clearInterval(reloj); document.removeEventListener('visibilitychange', pedir); W.removeEventListener('focus', pedir); };
  }, [activo, hay]);
  return c;
}
