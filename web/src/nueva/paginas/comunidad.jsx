// COMUNIDAD: Publicaciones, Buscar rival e Invita y gana, con su fila de pestañas (la cuarta, Crews, es `crews.jsx`).
// Cada parte tiene su dirección de siempre: `#/publicaciones` (y `#/publicaciones/<id>`, que abre esa publicación),
// `#/rival` e `#/invitar`. `#/comunidad` abre Publicaciones.
// Sus partes: comunidad_publicaciones.jsx, comunidad_rival.jsx, comunidad_invita.jsx y comunidad_util.jsx.
import { usarCss } from '../../css.js';
import css from './comunidad.css?inline';
import { PartesComunidad } from './comunidad_util.jsx';
import Publicaciones from './comunidad_publicaciones.jsx';
import Rival, { faltaRival } from './comunidad_rival.jsx';
import Invita from './comunidad_invita.jsx';

/** Lo que le falta para salir entera: se pide mientras se va la otra página (App.jsx) */
export const antes = (ruta) => (ruta.pagina === 'rival' ? faltaRival() : null);

export default function Comunidad({ liga, ruta, ir }) {
  usarCss('n-comunidad', css);
  const en = ruta.pagina === 'rival' ? 'rival' : ruta.pagina === 'invitar' ? 'invitar' : 'publicaciones';
  return (
    <main className="cm" id="cmm">
      <PartesComunidad en={en} ir={ir} />
      {en === 'rival' ? <Rival liga={liga} ruta={ruta} ir={ir} /> : en === 'invitar' ? <Invita liga={liga} ruta={ruta} ir={ir} /> : <Publicaciones liga={liga} ruta={ruta} ir={ir} />}
    </main>
  );
}
