// La llave por su dirección: `#/llave/<n>` (los links que ya circulan y «Compartir») y `#/llave/v:<id>`, la que se está rapeando.
//   · en vivo → su página (llave_viva.jsx);
//   · doble eliminación sin grabación → su página (llave_doble.jsx);
//   · las demás → la misma ventana que abre Eventos (`VentanaLlave`); al cerrarla se va a Eventos (salvo que ya se haya ido a otra
//     página desde adentro).
import { Vacio } from '../piezas.jsx';
import { useGrabados } from '../../grabado.js';
import { esDoble } from '../../arriba.jsx';
import { Comentarios, Nota, VentanaLlave, useLlave } from './eventos_llave.jsx';
import { quienId } from './eventos_grabaciones.jsx';
import { nombreLl, pubsDe } from './eventos_util.jsx';
import LlaveViva from './llave_viva.jsx';
import LlaveDoble from './llave_doble.jsx';

function Guardada({ liga, n, ir, momento }) {
  const [L] = useLlave(liga, n);
  const G = useGrabados(n, quienId());
  const ll = L && L !== 'error' ? L : null;
  if (ll && G === null && esDoble(ll.rondas)) {
    const pub = pubsDe(liga)[String(n)];
    return (
      <LlaveDoble key={n} liga={liga} n={n} ll={ll} ir={ir}>
        <Nota n={n} nombre={nombreLl(liga, ll)} ir={ir} />
        {pub ? <section className="px-come" aria-label="Comentarios"><div className="an"><h2 className="gr">¿Qué te pareció?</h2><Comentarios liga={liga} it={pub} /></div></section> : null}
      </LlaveDoble>
    );
  }
  return <VentanaLlave liga={liga} n={n} enPagina momento={momento} alCerrar={() => { if (/llave/.test(location.pathname + location.hash)) ir('eventos'); }} abrir={(x) => ir('llave/' + encodeURIComponent(x))} ir={ir} />;
}

export default function Llave({ liga, ruta, ir }) {
  const n = String(((ruta && ruta.partes) || [])[0] || '');
  if (n.indexOf('v:') === 0) return <LlaveViva key={n} liga={liga} id={n.slice(2)} ir={ir} />;
  if (!/^\d{1,9}$/.test(n)) {
    return (
      <div className="ev-nada" style={{ padding: '80px 24px' }}>
        <Vacio titulo="Esa llave no está" texto="Puede que el enlace esté mal copiado." boton={{ texto: 'Ver los eventos', onClick: () => ir('eventos') }} />
      </div>
    );
  }
  // un link de «Compartir este momento»: `?t=<batalla>-<segundo>`
  const m = /^(\d{1,4})-(\d{1,5})$/.exec((ruta && ruta.q && ruta.q.t) || '');
  return <Guardada liga={liga} n={n} ir={ir} momento={m ? { k: m[1], s: Number(m[2]) } : null} />;
}
