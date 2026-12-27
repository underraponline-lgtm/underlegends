// Los perfiles de la página nueva: un rapero (`#/r/<clave>`), un servidor (`#/sv/<SIGLA>`), una crew (`#/crew/<id>`) y un
// país (`#/pais/<cc>`). Las cuatro rutas llegan aquí (`rutas.json`) y cada una se dibuja en su archivo:
// `perfiles_rapero.jsx` (con `perfiles_abajo.jsx` y `perfiles_util.jsx`), `perfiles_servidor.jsx`, `perfiles_crew.jsx` y
// `perfiles_pais.jsx`. El CSS del rapero es `perfiles.css`; el de los otros tres, `perfiles_entidad.css`.
//
// ⚠️ La llave (`#/llave/<n>`), los famosos (`#/global/<persona>`) y una competencia (`#/competencia/<id>`) no pasan por
// aquí: mientras no tengan su página nueva, abren la de hoy.
import { Vacio } from '../piezas.jsx';
import PerfilRapero from './perfiles_rapero.jsx';
import PerfilServidor from './perfiles_servidor.jsx';
import PerfilCrew from './perfiles_crew.jsx';
import PerfilPais from './perfiles_pais.jsx';

export default function Perfiles({ liga, ruta, ir }) {
  const que = ruta.pagina;
  const id = (ruta.partes || [])[0] || '';
  if (que === 'r' && id) return <PerfilRapero liga={liga} k={id} ruta={ruta} ir={ir} />;
  if (que === 'sv' && id) return <PerfilServidor liga={liga} sv={id} ruta={ruta} ir={ir} />;
  if (que === 'crew' && id) return <PerfilCrew liga={liga} id={id} ruta={ruta} ir={ir} />;
  if (que === 'pais' && id) return <PerfilPais liga={liga} cc={String(id).toLowerCase()} ruta={ruta} ir={ir} />;
  // una dirección a medias (`#/r`, `#/sv`): a dónde sí hay algo que ver
  const donde = que === 'sv' ? ['socios', 'Ver los servidores'] : que === 'crew' ? ['crews', 'Ver las crews'] : ['ranking', 'Ir al Ranking'];
  return <Vacio titulo="Falta a quién mirar" texto="Ese enlace llegó incompleto." boton={{ texto: donde[1], onClick: () => ir(donde[0]) }} />;
}
