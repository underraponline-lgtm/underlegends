// ✋ «A MANO» DEL DASHBOARD NUEVO (28/12/2026), sólo de Dlx: dar o cambiar, la radio, los sorteos, las votaciones, el directo y las fotos.
// El dibujo es `man()` del artifact; cada parte vive en su archivo y hace lo mismo que hace el Dashboard de hoy, con las mismas órdenes.
import { Suspense, lazy } from 'react';
import { usarCss } from '../../css.js';
import css from './dash_amano.css?inline';
import { Caja, Cargando, Tab } from './dash_nucleo.jsx';

const QUE = {
  dar: lazy(() => import('./dash_amano_dar.jsx')),
  rad: lazy(() => import('./dash_amano_radio.jsx')),
  sor: lazy(() => import('./dash_amano_sorteo.jsx')),
  vot: lazy(() => import('./dash_amano_voto.jsx')),
  tra: lazy(() => import('./dash_amano_directo.jsx')),
  fot: lazy(() => import('./dash_amano_fotos.jsx')),
  cie: lazy(() => import('./dash_amano_cierre.jsx')),
};
const PARTES = [['dar', 'Dar o cambiar'], ['rad', 'Radio'], ['sor', 'Sorteos'], ['vot', 'Votaciones'], ['tra', 'Transmitir y grabar'], ['fot', 'Fotos'], ['cie', 'Cierre']];
export default function AMano({ D, partes }) {
  usarCss('n-dash-amano', css);
  if (!D.owner) return <Caja t="A mano"><p>Esto es sólo de Dlx.</p></Caja>;
  const en = QUE[partes[0]] ? partes[0] : 'dar', P = QUE[en], dir = ((D.d.roles || {}).dir || []).filter((p) => p[2]);
  return <div className="sf-an"><Tab L={PARTES} on={en} va={(k) => D.va('amano/' + k)} et="Partes de A mano" /><Suspense fallback={<Cargando />}><P D={D} dir={dir} arg={partes.slice(1)} /></Suspense></div>;
}
