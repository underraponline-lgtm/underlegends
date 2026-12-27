// 🎒 EL INVENTARIO, EN LA PÁGINA NUEVA. El título y el marco son de aquí; el vestidor de adentro es el de hoy
// (`Inventario` de web/src/tags_inv.jsx), entero: la tarjeta viva, las ranuras, tus looks, tu estilo de juego, tu perfil,
// la Colección y lo de la Tienda. Así ponerse, probarse y guardar hacen exactamente lo mismo que hoy.
//
// ⚠️ LA TARJETA VA SIEMPRE COMO LA NORMAL: la dibuja `CartaViva` con tus piezas, no pasa por la tarjeta de tu crew.
// 🧩 LUGAR PARA EL CHAT DE CREWS: «Normal / De mi crew». En la maqueta es un par de botones arriba de la tarjeta de
// Temporada, y sale sólo si la crew tiene la suya aprobada y prendida. Va en `EligeEdicion`, aquí abajo: hoy devuelve
// `null` porque el dato y la ruta todavía no existen (sin dato no hay pieza). Sus clases ya están en cuenta.css
// (`.ct-e7`). Quien lo conecte recibe la clave de la persona y la tarjeta abierta.
// ⚠️ La maqueta reparte el Inventario en ocho partes (TAG, Marco, Efecto, Nombre, Foto, Fondos, Batallas, Entrada) con
// otro dibujo. Eso NO está hecho: ver el informe.
import { usarCss } from '../../css.js';
import { Inventario as InventarioHoy } from '../../tags_inv.jsx';
import cssInv from './cuenta_inv_hoy.css?inline';
import { Hoy } from './cuenta_util.jsx';

const CSS_HOY = ['n-cuenta-inv-hoy', cssInv];
const CARTAS = ['temporada', 'competitivo', 'servidor', 'pais'];

/** 🧩 «Normal / De mi crew»: lo conecta el chat de Crews. Sin su dato, nada */
// eslint-disable-next-line no-unused-vars
function EligeEdicion({ k, carta }) {
  return null;
}

export default function Inventario({ liga, dc, carta, ranura, ir }) {
  // el CSS de la cuenta ya lo puso cuenta.jsx; esto es por si esta parte se monta sola
  usarCss('n-cuenta-inv-hoy', cssInv);
  const k = (liga.yo && liga.yo.k) || (dc && dc.clave) || '';
  return (
    <section className="ct-in" aria-labelledby="ct-inv-t"><div className="ct-an">
      <button type="button" className="ct-lk ct-vo" onClick={() => ir('cuenta/tuyo')}>Volver a lo tuyo</button>
      <h1 id="ct-inv-t" className="ct-gr">Inventario</h1>
      <EligeEdicion k={k} carta={CARTAS.indexOf(carta) >= 0 ? carta : 'temporada'} />
      <Hoy css={CSS_HOY}>
        {/* la llave: un link a otra tarjeta u otra ranura abre el vestidor en ese lugar */}
        <InventarioHoy key={(carta || '') + '|' + (ranura || '')} liga={liga} dc={dc} carta0={carta || ''} ranura0={ranura || ''} />
      </Hoy>
    </div></section>
  );
}
