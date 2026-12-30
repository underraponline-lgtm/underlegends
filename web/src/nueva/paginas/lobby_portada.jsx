// La portada del Lobby en el celular (Dlx, 30/12/2026: «nos quedamos con la D»): la escena del evento de borde a borde, tu
// nombre y tu puesto a la izquierda, tu tarjeta como una calcomanía a la derecha, y el evento con su botón. Todo sin deslizar.
// En tableta y computadora sigue `Escenario`, el de siempre (lobby.jsx): esto entra sólo hasta 740 px.
// ⚠️ Las marcas `data-toque` son las que busca el tutorial de tres toques (toques.jsx): una de tarjeta y una de evento.
import { Boton, Escudo, Foto, escena } from '../piezas.jsx';
import { usarCss } from '../../css.js';
import css from './lobby_portada.css?inline';
import { limpio, utc } from '../../liga.js';
import { temaPuesto } from '../extras.js';
import { escena as escenaSv, llaveEnVivo, tituloDe } from './eventos_util.jsx';
import { BotonAnotar } from './eventos_anotar.jsx';

const xs = (m) => '×' + String(m).replace('.', ',');
const mayus = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');

/** El nombre del evento entero: si es largo, más chico y en tres renglones, antes que cortado con puntos */
const Titulo = ({ children }) => <h2 className={'gr' + (String(children).length > 28 ? ' lar' : '')}>{children}</h2>;

/** Lo que va debajo del nombre: tu puesto y quién tienes arriba, o qué falta para tenerlo */
function lugar(liga, dc, f, conCartas) {
  if (!dc) return ['Tu tarjeta va aquí', 'Entra con tu cuenta y empieza la tuya'];
  if (!dc.clave) return ['Falta un paso', 'Verifícate y sale tu primera tarjeta'];
  if (!conCartas) return ['Tu tarjeta va aquí', 'Sale con el nivel 1 del Pase: dos Tareas del día alcanzan'];
  if (!f || !f.pos) return ['Todavía sin puesto', 'Compite en un evento y entras al Ranking'];
  const of = liga.oficiales(), i = of.findIndex((x) => x.k === dc.clave), arriba = i > 0 ? of[i - 1] : null;
  return ['Puesto ' + f.pos, arriba ? limpio(arriba.n) + ' va justo arriba' : f.pos === 1 ? 'Nadie va arriba de ti' : 'de la temporada'];
}

/** El evento: tu cruce en vivo, lo que está en vivo, el próximo, o un día sin nada */
function Evento({ liga, ir, ev, estado, abrirAnotar, cruce, textos, rapear, hayAhora }) {
  const c = ev.c;
  if (cruce) {
    const van = (cruce.contra || []).slice(0, 4).map((o) => limpio(o.n)).join(' y ');
    return (
      <div className={'lp-ev lb-' + cruce.estado} data-toque="evento" data-que="vivo">
        <Escudo sv={cruce.sv} t={54} />
        <div><p>{textos[0]}</p><Titulo>{van ? 'Contra ' + van : 'Ya estás en la próxima'}</Titulo></div>
        <Boton onClick={() => ir('llave/v:' + cruce.ll)}>Ver la llave</Boton>
      </div>
    );
  }
  if (c && ev.vivo) {
    const L = llaveEnVivo(c);
    return (
      <div className="lp-ev" data-toque="evento" data-que="vivo">
        <Escudo sv={c.sv} t={54} />
        <div><p className="viv">{ev.mio ? 'Tu evento está en vivo' : 'En vivo ahora'}</p><Titulo>{tituloDe(liga, c, true)}</Titulo></div>
        <Boton onClick={() => ir(L ? 'llave/v:' + L.id : 'eventos')}>{L ? 'Ver la llave' : 'Ver el evento'}</Boton>
      </div>
    );
  }
  if (c) {
    const m = liga.pre ? null : liga.multEn(c.sv, ev.cuando), ms = utc(ev.cuando) - liga.ahora;
    return (
      <div className="lp-ev" data-toque="evento">
        <Escudo sv={c.sv} t={54} />
        <div>
          <p><span>{c.sh ? 'Hoy' : mayus(liga.dia(ev.cuando))}</span>{!c.sh && ms > 0 && ms < 12 * 3600000 ? <span>en {liga.falta(ev.cuando).toLowerCase()}</span> : null}{m && m.x > 1 ? <b>{xs(m.x)} puntos</b> : null}</p>
          <Titulo>{tituloDe(liga, c, true)}</Titulo>
        </div>
        <BotonAnotar liga={liga} c={c} estado={estado} abrir={abrirAnotar} />
      </div>
    );
  }
  return (
    <div className="lp-ev lp-no" data-toque="evento" data-que="no">
      <div><p>{hayAhora ? 'Hay gente rapeando ahora' : 'Hoy nadie anunció evento'}</p><h2 className="gr">Igual hay ritmo</h2></div>
      <Boton onClick={() => (rapear ? rapear() : ir('eventos'))}>{rapear ? 'Rapear ahora' : 'Ver los eventos'}</Boton>
    </div>
  );
}

/** `nombre`: el nombre ya dibujado con su letra. `textos`: lo que dice tu cruce en vivo. `carta`: cuál de tus tarjetas va, o nada */
export function Portada({ liga, ir, dc, f, nombre, carta, ev, estado, abrirAnotar, cruce, textos, rapear, hayAhora, debajo }) {
  usarCss('n-lobby-pd', css);
  const sv = cruce ? cruce.sv : ev.c ? ev.c.sv : '';
  // con un tema puesto manda el tuyo: es lo que elegiste ver
  const fondo = (!temaPuesto() && escenaSv(sv)) || escena(liga, 'escena');
  const k = dc && dc.clave, [grande, chico] = lugar(liga, dc, f, !!carta);
  const alTocar = () => { if (carta) ir('r/' + encodeURIComponent(k)); else if (!dc) { if (window.urlLogin) location.href = window.urlLogin('s'); } else ir(k ? 'pase' : 'cuenta/verificar'); };
  return (
    <div className="lp">
      {fondo ? <Foto className="lp-f" src={fondo} lazy={false} fetchpriority="high" /> : null}
      <div className="lp-c">
        <div className="lp-yo">
          <div>{nombre}<b className={'gr lp-p' + (grande.length > 12 ? ' lar' : '')}>{grande}</b><p>{chico}</p></div>
          <button type="button" className={carta ? 'lp-t' : 'lp-t va'} data-toque="tarjeta" data-que={carta ? 'si' : undefined} aria-label={carta ? 'Tu tarjeta. Ver tu perfil' : grande + '. ' + chico} onClick={alTocar}>
            {carta ? <Foto src={liga.cartaUrl(k, carta)} lazy={false} /> : <svg viewBox="0 0 100 92" aria-hidden="true"><circle cx="50" cy="28" r="24" /><path d="M4 92c2-30 20-38 46-38s44 8 46 38z" /></svg>}
          </button>
        </div>
        <Evento liga={liga} ir={ir} ev={ev} estado={estado} abrirAnotar={abrirAnotar} cruce={cruce} textos={textos} rapear={rapear} hayAhora={hayAhora} />
      </div>
      {debajo ? <div className="lp-d">{debajo}</div> : null}
    </div>
  );
}
