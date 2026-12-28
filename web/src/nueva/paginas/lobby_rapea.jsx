// La ventana «Rapear ahora» del Lobby (`d.anx` de la maqueta): a quién le puedes caer ahora mismo, y si no hay nadie, las salas con
// beat que están abiertas todo el día. A la izquierda la escena del servidor; a la derecha un solo botón y, debajo, lo otro que puedes hacer.
// ⚠️ «Avísame cuando haya gente» no está: detrás no hay nada que avise. Nada de aquí es de ejemplo.
import { useRef } from 'react';
import { limpio } from '../../liga.js';
import { linksDe } from '../../ahora_mismo.jsx';
import { Cara, Escudo, Hoja } from '../piezas.jsx';
import { conEscena, tituloDe, useFocoPrincipal } from './eventos_util.jsx';

const FIJA = { boombap: 'boombap', tempo: 'doble tempo', drill: 'drill', mix: 'mezcla' };
const NUM = ['', 'Una sala', 'Dos salas', 'Tres salas', 'Cuatro salas'];
const junta = (xs) => (xs.length > 1 ? xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1] : xs.join(''));

/** De qué servidor es una sala fija: `/api/ahora` trae sólo el número del servidor, que va en la dirección de su logo */
export const svDe = (liga, g) => (Object.entries(liga.svs || {}).find(([, s]) => s && String(s.logo || '').includes('/icons/' + g + '/')) || ['DRA'])[0];

export function VentanaRapear({ liga, ir, dc, salas, fijas, ev, estado, abrirAnotar, abierta, alCerrar }) {
  const der = useRef(null);
  useFocoPrincipal(der, abierta ? 'si' : '');
  const x = salas[0] || null;
  const nomSv = (sv) => limpio((liga.svs[sv] || {}).nombre || sv);
  const f0 = fijas[0] || null, svF = f0 ? svDe(liga, f0.g) : '';
  const sv = x ? x.sv : svF;
  const L = x ? linksDe(x, liga.svs[x.sv]) : null;
  const u = x ? L.canal || L.inv : f0 ? 'https://discord.com/channels/' + f0.g + '/' + f0.c : '';
  const nuevo = !(dc && dc.clave);
  // alguien de tu nivel: el que va justo arriba de ti en la tabla o, si vas primero, el que te sigue
  const of = liga.oficiales(), i = nuevo ? -1 : of.findIndex((f) => f.k === dc.clave), rival = i < 0 ? null : of[i - 1] || of[i + 1] || null;
  const c = ev && ev.c, puede = !!(estado && estado.on);
  const va = (r) => { alCerrar(); ir(r); };
  const sala = x ? limpio(x.n || 'Llamada').replace(/^[^\p{L}\p{N}]+/u, '').replace(/\s*\([^)]*\)\s*$/, '') : '';
  const cypher = /cypher/i.test(sala);
  const otros = [];
  if (c) {
    otros.push(<li key="e"><Escudo sv={c.sv} t={44} /><div><b>{tituloDe(liga, c, true)}</b><span>{ev.vivo ? 'En vivo ahora' : c.sh ? 'Hoy' : liga.dia(ev.cuando)}{ev.mio ? '. Estás en la lista' : ''}</span></div>
      {ev.vivo || ev.mio || !puede ? <button type="button" className="ev-ax-k" onClick={() => va('eventos')}>Ver</button> : <button type="button" className="ev-ax-k" onClick={() => { alCerrar(); abrirAnotar(c); }}>Anotarme</button>}</li>);
  }
  if (rival) {
    otros.push(<li key="r"><Cara k={rival.k} n={rival.n} t={44} /><div><b>Pídele batalla a {limpio(rival.n)}</b><span>{x ? 'Es de tu nivel. Le llega un aviso' : 'Es de tu nivel. Ustedes arreglan la hora'}</span></div>
      <button type="button" className="ev-ax-k" onClick={() => va('rival')}>Pedirle</button></li>);
  }
  return (
    <Hoja abierta={abierta} alCerrar={alCerrar} fondo="papel" className="ev-ax lb-rap" etiqueta="Rapear ahora">
      <div className="ev-ax-g">
        <div className="ev-ax-l" style={conEscena(sv)}>
          <Escudo sv={sv} t={64} className="ev-ax-s" />
          <mark>{x ? 'Ahora mismo' : 'Todo el día'}</mark>
          <h2 className="ev-tg">{x ? sala : 'Con beat'}</h2>
          <p>{x ? 'En ' + nomSv(x.sv) + '.' : (NUM[fijas.length] || fijas.length + ' salas') + ' en ' + nomSv(svF) + ': ' + junta(fijas.map((s) => FIJA[s.e])) + '.'}</p>
        </div>
        <div className="ev-ax-r" ref={der}>
          {!x ? <>
            <h3 className="ev-tg">Ahora mismo no hay nadie</h3>
            <p className="ev-ax-x">El beat ya está sonando: calienta tú y el que llegue te encuentra.</p>
          </> : nuevo ? <>
            <h3 className="ev-tg">Entra a escuchar primero</h3>
            <p className="ev-ax-x">{cypher ? 'Un cypher es una ronda: cada uno suelta lo suyo y nadie gana ni pierde. ' : ''}Con el micro cerrado nadie te pide nada.</p>
          </> : <>
            <h3 className="ev-tg">Aquí hay gente rapeando</h3>
            <div className="lb-anc"><p><b className="gr">{x.p}</b><span>en la llamada</span></p>{x.m ? <p><b className="gr">{x.m}</b><span>con el micro abierto</span></p> : null}</div>
            <p className="ev-ax-x">Entras, saludas y pides turno.</p>
          </>}
          {u ? <a className="ev-ax-b lb-rab" href={u} target="_blank" rel="noopener">{!x ? 'Entrar a practicar' : nuevo ? 'Entrar a escuchar' : cypher ? 'Entrar al cypher' : 'Entrar a la sala'}</a> : null}
          {otros.length ? <><h4>O si prefieres</h4><ul className="lb-ot">{otros}</ul></> : null}
        </div>
      </div>
    </Hoja>
  );
}
