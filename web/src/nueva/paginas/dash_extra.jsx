// 🧰 LO QUE EL SERVIDOR LE DEJA HACER A QUIEN NO TIENE AJUSTES (29/12/2026, probado rol por rol): sacar o devolver una llave (`reportes`) y
// quitar un fondo que ya se ve (`fondos`). Son las mismas cajas de Ajustes; aquí las encuentra el moderador y el asistente en su parte.
import { usarCss } from '../../css.js';
import css from './dash_ajustes.css?inline';
import { FondosGente, LlavesCuentan } from './dash_ajustes_ll.jsx';
import { Caja } from './dash_nucleo.jsx';

export default function Extra({ D, que }) {
  usarCss('n-dash-ajustes', css);
  return <div className="dx-la">{que === 'llaves' ? <LlavesCuentan D={D} /> : <Caja t="Los fondos de la gente"><FondosGente D={D} /></Caja>}</div>;
}
