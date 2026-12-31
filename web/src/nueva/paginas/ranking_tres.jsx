// ❓ «¿QUÉ MIDE CADA UNO?» (31/12/2026). Dlx: al principio la gente creía que en el Competitivo gana el que más compite. La
// Temporada, el Competitivo y el ELO, uno al lado del otro, con quién va primero en cada uno y tu puesto en los tres. Lo que lo
// explica es el ejemplo de verdad: quien va primero en la Temporada, dónde está en el Competitivo.
import { useEffect, useRef } from 'react';
import { Enlace } from '../enlace.jsx';
import { Quien, pl } from './ranking_util.jsx';

export default function Tres({ filas, yoK, alCerrar }) {
  const d = useRef(null);
  useEffect(() => { try { d.current.showModal(); } catch (e) { d.current.setAttribute('open', ''); } }, []);
  const cerrar = () => { try { d.current.close(); } catch (e) { alCerrar(); } };
  const [T, C] = ['tem', 'com'].map((id) => filas.find((x) => x.id === id));
  const uno = T && T.L[0], otro = C && C.L[0], ahi = uno && C ? C.L.find((x) => x.k === uno.k) : null;
  return (
    <dialog className="k3" ref={d} aria-label="Qué mide cada ranking" onClose={alCerrar} onClick={(e) => { if (e.target === d.current) cerrar(); }}>
      <div>
        <button type="button" className="k3x" aria-label="Cerrar" onClick={cerrar}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
        <h2 className="gr">¿Qué mide cada uno?</h2>
        <ul>
          {filas.map(({ id, t, a, dice, tono, L }) => {
            const yo = yoK ? L.find((x) => x.k === yoK) : null, p = L[0];
            return (
              <li key={id} style={{ '--k': tono[0], '--kt': tono[1] }}>
                <Enlace a={a} onClick={() => { cerrar(); window.location.hash = '#/' + a; }}>
                  <b className="gr">{t}</b>
                  <span>{dice}</span>
                  {p ? <i><Quien f={p} t={44} /><small>{'1.º ' + p.nn}{yoK && yoK !== p.k ? <em>{yo && yo.p ? 'Tú, ' + yo.p + '.º' : 'Tú, sin puesto'}</em> : null}</small></i> : null}
                </Enlace>
              </li>
            );
          })}
        </ul>
        {uno && otro && uno.k !== otro.k ? (
          <p>{uno.nn + ' va primero en la Temporada: compitió en ' + pl(uno.ev || 0, 'evento') + '. En el Competitivo ' + (ahi && ahi.p ? 'es el ' + ahi.p + '.º' : 'todavía no está') + ': ahí cuenta qué tan lejos llegas, no cuántas veces vas.'}</p>
        ) : null}
      </div>
    </dialog>
  );
}
