// 🎒 EL INVENTARIO, EN LA PÁGINA NUEVA. El título y el marco son de aquí; el vestidor de adentro es el de hoy
// (`Inventario` de web/src/tags_inv.jsx), entero: la tarjeta viva, las ranuras, tus looks, tu estilo de juego, tu perfil,
// la Colección y lo de la Tienda. Así ponerse, probarse y guardar hacen exactamente lo mismo que hoy.
//
// ⚠️ LA TARJETA VA SIEMPRE COMO LA NORMAL: la dibuja `CartaViva` con tus piezas, no pasa por la tarjeta de tu crew.
// 🧩 LUGAR PARA EL CHAT DE CREWS: «Normal / De mi crew». En la maqueta es un par de botones arriba de la tarjeta de
// Temporada, y sale sólo si la crew tiene la suya aprobada y prendida. Va en `EligeEdicion`, aquí abajo: hoy devuelve
// `null` porque el dato y la ruta todavía no existen (sin dato no hay pieza). Sus clases ya están en cuenta.css
// (`.ct-e7`). Quien lo conecte recibe la clave de la persona y la tarjeta abierta.
// 🚪 POR FUERA ES LA PÁGINA NUEVA: el título, tus números y la fila de puertas. Las puertas son las cinco pestañas del
// vestidor de hoy (Tarjetas, Perfil, Estilo de juego, Colección, De la Tienda) vestidas como la fila de la maqueta
// (cuenta.css, `.ct-in .ct-hoy .ves-sec`): siguen siendo SUS botones, así pasar de una a otra no pierde lo que te estás
// probando. Las ocho partes de la maqueta (Nombre, Foto, Fondos, Batallas y Entrada sueltas) viven hoy juntas dentro de
// «De la Tienda»: separarlas pide tocar el vestidor.
// ⚠️ Si lo tuyo no llega (la sesión venció, sin red), no queda la pantalla vacía: se dice y se ofrece probar de nuevo.
import { useState } from 'react';
import { Inventario as InventarioHoy } from '../../tags_inv.jsx';
import { Vacio } from '../piezas.jsx';
import cssInv from './cuenta_inv_hoy.css?inline';
import { Hoy, entrar, tagsGanados, useMio } from './cuenta_util.jsx';

const CSS_HOY = ['n-cuenta-inv-hoy', cssInv];
const CARTAS = ['temporada', 'competitivo', 'servidor', 'pais'];

/** 🧩 «Normal / De mi crew»: lo conecta el chat de Crews. Sin su dato, nada */
// eslint-disable-next-line no-unused-vars
function EligeEdicion({ k, carta }) {
  return null;
}

export default function Inventario({ liga, dc, carta, ranura, ir }) {
  const k = (liga.yo && liga.yo.k) || (dc && dc.clave) || '';
  const [vuelta, setVuelta] = useState(0);
  // lo tuyo, del mismo pedido que usa Lo tuyo (una vez por visita): dice si hay con qué abrir el vestidor
  const mio = useMio(dc, vuelta);
  const tags = tagsGanados(mio);
  const marcos = mio && mio.marcos && Array.isArray(mio.marcos.tienes) ? mio.marcos.tienes.length : null;
  const sinSesion = !!(mio === null);
  return (
    <section className="ct-in" aria-labelledby="ct-inv-t"><div className="ct-an">
      <button type="button" className="ct-lk" onClick={() => ir('cuenta/tuyo')}>Volver a lo tuyo</button>
      <div className="ct-inh">
        <div><h1 id="ct-inv-t">Inventario</h1><p>Toca una pieza y tu tarjeta se la prueba. No se guarda hasta que tú digas.</p></div>
        {tags != null || marcos != null ? (
          <dl className="ct-inn">
            {tags != null ? <div><dd>{tags}</dd><dt>TAGs</dt></div> : null}
            {marcos != null ? <div><dd>{marcos}</dd><dt>Marcos</dt></div> : null}
          </dl>
        ) : null}
      </div>
      {mio === undefined ? <p className="ct-nota" role="status">Cargando lo tuyo…</p>
        : sinSesion ? (
          <Vacio titulo="No pude traer lo tuyo" texto="Puede que tu sesión se haya cerrado, o que no haya conexión. Prueba de nuevo; si sigue igual, entra otra vez."
            boton={{ texto: 'Probar de nuevo', onClick: () => setVuelta((n) => n + 1) }} />
        ) : (
          <>
            <EligeEdicion k={k} carta={CARTAS.indexOf(carta) >= 0 ? carta : 'temporada'} />
            <Hoy css={CSS_HOY}>
              {/* la llave: un link a otra tarjeta u otra ranura abre el vestidor en ese lugar */}
              <InventarioHoy key={(carta || '') + '|' + (ranura || '')} liga={liga} dc={dc} carta0={carta || ''} ranura0={ranura || ''} />
            </Hoy>
          </>
        )}
      {sinSesion ? <p><button type="button" className="ct-lk" onClick={() => entrar()}>Entrar otra vez</button></p> : null}
    </div></section>
  );
}
