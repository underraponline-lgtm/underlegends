// 💪 «¿CÓMO SUBO?» (31/12/2026). Dlx, 13/11/2026: «a veces la gente no sabe cómo mejorar la eficiencia, consistencia, dominancia,
// racha o diversidad… crea un botón ahí» y «que no sea algo que agrande la página… que sea un pop up». Se perdió al rehacer el
// Ranking y el perfil. Los textos y los pesos vienen en la Guía del payload (`_como_subir()` de bot/subir_web.py, desde
// `competitivo.ANCLAS`): si una vara se mueve, aquí cambia sola.
// `S`: `liga.d.guia.score`, `[ícono, nombre, qué es, cuánto pesa, [qué mide, cómo se sube, qué pide el 100]]`. `dm`: tus cinco, en
// ese orden; con ellas van primero las que más puntos te dejan por ganar (lo que pesa × lo que te falta)
import { useEffect, useRef } from 'react';
import { usarCss } from '../../css.js';
import css from './sube.css?inline';

export default function Sube({ S, dm, conf, nom, alCerrar }) {
  usarCss('n-sube', css);
  const d = useRef(null);
  useEffect(() => { try { d.current.showModal(); } catch (e) { d.current.setAttribute('open', ''); } }, []);
  const cerrar = () => { try { d.current.close(); } catch (e) { alCerrar(); } };
  const L = (S || []).map((x, i) => {
    const v = dm ? Math.max(0, Math.min(100, dm[i] || 0)) : null;
    return { n: nom ? nom(x[1]) : x[1], w: x[3] || 0, t: Array.isArray(x[4]) ? x[4] : [], v, falta: v == null ? 0 : (x[3] || 0) * (100 - v) };
  });
  if (dm) L.sort((a, b) => b.falta - a.falta);
  const tope = (conf || []).length ? conf[conf.length - 1][0] : 0;
  return (
    <dialog className="sub5" ref={d} aria-label="Cómo subir en el Competitivo" onClose={alCerrar} onClick={(e) => { if (e.target === d.current) cerrar(); }}>
      <div>
        <button type="button" className="x5" aria-label="Cerrar" onClick={cerrar}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
        <h2>Cómo subir en el Competitivo</h2>
        <p>Tu número sale de estas cinco, cada una de 0 a 100. No gana el que más compite: gana el que llega lejos, y en varios servidores.</p>
        {dm && L[0] && L[0].falta ? <p>Donde más te queda por ganar: <b>{L[0].n}</b></p> : null}
        <ul>
          {L.map((x, i) => (
            <li key={x.n} className={dm && !i ? 'mas' : undefined}>
              <h3>{x.n}<small>{'Pesa ' + x.w + ' %'}</small></h3>
              {x.v == null ? null : <strong aria-label={'Tienes ' + x.v + ' de 100'}>{x.v}</strong>}
              {x.v == null ? null : <i aria-hidden="true" style={{ '--v': x.v + '%' }} />}
              {x.t[1] ? <p>{x.t[1]}</p> : null}
              {x.t[2] ? <p className="c5">Llegas a 100 con <span>{x.t[2]}</span></p> : null}
            </li>
          ))}
        </ul>
        <p className="f5">{'Sólo cuentan los eventos de servidores Tier 1 y 2.' + (tope ? ' Hasta los ' + tope + ' eventos el número sale un poco más bajo, porque todavía son pocos.' : '')}</p>
      </div>
    </dialog>
  );
}
