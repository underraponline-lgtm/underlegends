// 🔌 LO QUE PIDEN LAS PIEZAS COMPARTIDAS. Las historias, los Drops, los comentarios y ULAYA son los mismos de la página de antes, y varios de sus
// botones no van a ningún lado por su cuenta: mandan un aviso (`lg:carta`, `lg:hoja-cm`…) que allá oía App.jsx. En la página nueva no lo oía
// nadie, así que se tocaban y no pasaba nada (31/12/2026, Dlx: «fíjate que todos los botones funcionen»). Se oyen todos acá.
// ⚠️ Un aviso nuevo de una pieza compartida se suma acá: `herramientas/avisos_sordos.py --auto` (en CI) corta si alguno quedó sin nadie.
import { useEffect } from 'react';
import { refrescar as refrescarDrops } from '../drops.jsx';
import { ir } from './rutas.js';
import { pedirToques } from './toques.js';

const W = window;
export function useDeAntes() {
  useEffect(() => {
    const O = {
      // «Ver su tarjeta» de una historia: la tarjeta está arriba de todo en su perfil
      'lg:carta': (d) => { const k = String(d || '').split('|')[0]; if (k) ir('r/' + encodeURIComponent(k)); },
      // comentar una publicación desde una historia: a esa publicación, con sus comentarios
      'lg:hoja-cm': (d) => { if (d && d.id) ir('publicaciones/' + encodeURIComponent(d.id)); },
      // «ábrelo en tus Drops» cuando ya no hay ninguno por abrir ahí mismo
      'lg:abrir-drops': () => ir('pase/drops'),
      // te acaba de tocar uno (la ruleta, votar las encuestas, un paso del camino, la app): aparece sin recargar
      'lg:cofre': () => refrescarDrops(),
      'lg:tesoro-app': () => refrescarDrops(),
      // gastaste o cobraste Puntos: el saldo de la cabecera y de la Tienda
      'lg:saldo': () => { if (typeof W.pedirBilletera === 'function') W.pedirBilletera(); },
      'lg:tour': () => { pedirToques(); ir(''); },
      'lg:aprende': () => ir('guia'),
    };
    const L = Object.entries(O).map(([k, f]) => { const g = (e) => f(e && e.detail); W.addEventListener(k, g); return [k, g]; });
    return () => L.forEach(([k, g]) => W.removeEventListener(k, g));
  }, []);
}
