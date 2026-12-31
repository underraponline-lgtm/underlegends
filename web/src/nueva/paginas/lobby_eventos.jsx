// 🏠 LAS DOS TARJETAS DEL LOBBY, EN LA PÁGINA NUEVA (31/12/2026). Dlx las pidió el 26/12 («si dale, arma las tarjetas del lobby»)
// y al cambiar de página se quedaron en la de antes: «Tu primera competencia», para quien empieza, y «Te guardamos un lugar»,
// para quien lleva 45 días sin competir. Acá va sólo cómo se ven: quién la ve, la fecha, anotarse y la vuelta de Discord son
// los de `web/src/lobby_eventos.jsx`, uno solo para las dos páginas.
import { usarCss } from '../../css.js';
import { EventoLobby, EventosParaTi } from '../../lobby_eventos.jsx';
import css from './lobby_eventos.css?inline';

const BOT = { ir: 'bt nv-bt nv-t-m nv-bt-ch', sec: 'lk levn-no' };

/** En el Lobby: la tuya, o nada */
export function ParaTiLobby({ liga, dc }) {
  usarCss('n-lobby-eventos', css);
  return <div className="levn"><EventoLobby liga={liga} dc={dc} bot={BOT} /></div>;
}

/** En Eventos: las que haya, para todos */
export function ParaTiEventos({ liga, dc }) {
  usarCss('n-lobby-eventos', css);
  return <div className="levn levn-ev"><EventosParaTi liga={liga} dc={dc} bot={BOT} /></div>;
}
