// Los perfiles de la página nueva: un rapero (`#/r/<clave>`), un servidor (`#/sv/<SIGLA>`), una crew (`#/crew/<id>`), un
// país (`#/pais/<cc>`), un famoso del Ranking Global (`#/global/<persona>`) y una competencia grande
// (`#/competencia/<id>`). Cada uno se dibuja en su archivo. El CSS del rapero es `perfiles.css`; el del país, `pais_maq.css`; el de la crew,
// `perfiles_entidad.css`; el del servidor, el famoso y la competencia, `entidad_maq.css` con `entidad.css`.
import { Vacio } from '../piezas.jsx';
import PerfilRapero from './perfiles_rapero.jsx';
import PerfilServidor from './perfiles_sv.jsx';
import Global from './perfiles_global.jsx';
import PerfilCrew from './perfiles_crew.jsx';
import PerfilPais from './pais.jsx';

export default function Perfiles({ liga, ruta, ir }) {
  const que = ruta.pagina;
  const id = (ruta.partes || [])[0] || '';
  if (que === 'r' && id) return <PerfilRapero liga={liga} k={id} ruta={ruta} ir={ir} />;
  if (que === 'sv' && id) return <PerfilServidor liga={liga} sv={id} ruta={ruta} ir={ir} />;
  if (que === 'crew' && id) return <PerfilCrew liga={liga} id={id} ruta={ruta} ir={ir} />;
  if (que === 'pais' && id) return <PerfilPais liga={liga} cc={String(id).toLowerCase()} ruta={ruta} ir={ir} />;
  if ((que === 'global' || que === 'competencia') && id) return <Global liga={liga} que={que} id={id} ir={ir} />;
  // una dirección a medias (`#/r`, `#/sv`): a dónde sí hay algo que ver
  const donde = que === 'sv' ? ['socios', 'Ver los servidores'] : que === 'crew' ? ['crews', 'Ver las crews'] : ['ranking', 'Ir al Ranking'];
  return <Vacio titulo="Falta a quién mirar" texto="Ese enlace llegó incompleto." boton={{ texto: donde[1], onClick: () => ir(donde[0]) }} />;
}
