// ↩️ «ATRÁS» CIERRA LO QUE ESTÁ ABIERTO (02/01/2027).
//
// Con un video, un corto o el menú del celular a pantalla entera, «Atrás» te sacaba de la página en vez de cerrarlo: se perdían el lugar y
// los filtros. Al abrir se suma un paso al historial (la misma dirección) y «Atrás» lo saca. Si se cierra de otra forma (la ✕, afuera, Esc),
// el paso se saca acá. Y si desde adentro se va a otra página, `ir()` de rutas.js pone la nueva EN SU LUGAR: no queda un paso vacío.
//
// ⚠️ Una sola por página y no una por ventana: al pasar de un video a un corto, el `history.back()` del que se cierra llegaría tarde y
// cerraría el que se acaba de abrir. `abierto` se queda en verdadero mientras haya algo abierto, sea cual sea.
import { useEffect, useRef } from 'react';

const W = typeof window !== 'undefined' ? window : {};
let n = 0;

/** ¿El lugar del historial en el que estamos es el de una ventana abierta? Lo mira `ir()` */
export const enVentana = () => { try { return !!(history.state && history.state.lgVen); } catch (e) { return false; } };

export function useAtras(abierto, cerrar) {
  const c = useRef(cerrar);
  c.current = cerrar;
  useEffect(() => {
    if (!abierto) return undefined;
    const id = (n += 1);
    let mio = false;
    // con lo que ya traía (`lgS` de altura.js): así sabe que la página es la misma y no la manda arriba
    try { history.pushState(Object.assign({}, history.state, { lgVen: id }), ''); mio = true; } catch (e) { /* sin historial */ }
    // `lg:dir` es «cambió la dirección» (web/montar.py): «atrás», o que desde adentro se fue a otra parte
    const f = () => { if (mio) { mio = false; c.current(); } };
    W.addEventListener('lg:dir', f);
    return () => {
      W.removeEventListener('lg:dir', f);
      if (!mio) return;
      mio = false;
      try {
        if (!history.state || history.state.lgVen !== id) return;
        // la página es la misma: que nadie vuelva a enrutar por esto (cerraría lo que se abre justo después, como ULAYA desde el menú)
        W.__lgMudo = 1;
        setTimeout(() => { W.__lgMudo = 0; }, 400);
        history.back();
      } catch (e) { /* queda un paso de más */ }
    };
  }, [abierto]);
}
