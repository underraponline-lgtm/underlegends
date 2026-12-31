// Une las aperturas nuevas con la página: le dice a `drops.jsx` que las use (sólo la página nueva las tiene) y les pasa el evento de hoy,
// que sale al final cuando ya no queda nada por abrir.
import { useEffect, useRef } from 'react';
import { ponerApertura } from '../../drops.jsx';
import { limpio, quienMira } from '../../liga.js';
import { idMsg } from '../paginas/eventos_util.jsx';
import { useProximo } from '../proximo.jsx';

export default function PuenteAperturas({ liga, k, ir }) {
  const P = useProximo(liga, k, false), ref = useRef(null);
  ref.current = { P, liga, ir, k };
  useEffect(() => ponerApertura(() => import('./index.js').then((m) => {
    // el dibujo de las piezas de la Tienda, con lo tuyo puesto
    m.ponerArte(() => { const { liga: l, k: yo } = ref.current; return import('./piezas.js').then((x) => x.piezasDe(l, quienMira().dc, yo).then((de) => (de ? { de, mide: x.mideFichas } : null))); });
    m.ponerHoy(() => {
      const { P: p, liga: l, ir: va } = ref.current;
      if (!p || (!p.vivo && Number(p.x.cuando) - Date.now() > 18 * 36e5)) return null;
      const c = l.dia(p.x.cuando).replace(' · ', ', '), id = idMsg(p.x.link);
      return { logo: l.logo(p.x.sv, false, 96), nombre: limpio(p.x.nombre), cuando: p.vivo ? 'Ahora mismo' : c[0].toUpperCase() + c.slice(1), boton: p.mio || !id ? 'Verlo' : 'Anotarme', abre: () => va(p.mio || !id ? 'eventos' : 'eventos/anotar/' + id) };
    });
    return m;
  })), []);
  return null;
}
