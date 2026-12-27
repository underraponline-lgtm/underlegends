// Las Tareas del Pase: las de hoy, las de la semana y las de toda la temporada. Se cumplen solas; aquí sólo se ven.
// Los textos, las metas y la XP de cada una vienen del servidor (`/api/avisos/pase` y, sin cuenta, la lista pública de
// `/api/avisos/pases`): la página no escribe ninguna. Copiado en chico de `TareasC` de web/src/pase.jsx.
import { ver } from '../../visto.js';
import { enNuevo, falta, xp } from './pase_util.jsx';

const hechas = (xs) => xs.filter((x) => x.hecha).length;
const sin = (xs, n) => (xs || []).slice(0, n || 99).map((t) => ({ id: t[0], t: t[1], d: t[2], meta: t[4], xp: t[5], lleva: 0, hecha: false }));

function Barra({ x }) {
  const meta = x.meta || 1, lleva = Math.min(x.lleva || 0, meta);
  if (meta < 2) return null;
  return (
    <span className="pz-ba">
      <i aria-hidden="true" style={{ '--n': Math.min(meta, 10) }}>{Array.from({ length: Math.min(meta, 10) }, (_, i) => <i key={i} className={i < Math.round((lleva / meta) * Math.min(meta, 10)) ? 'pz-ya' : ''} />)}</i>
      <span>{lleva} de {meta}</span>
    </span>
  );
}
function Tarea({ x, n, tag }) {
  return (
    <li className={x.hecha ? 'pz-ya' : ''}>
      <b className="pz-tn td-gr" aria-hidden="true">{x.hecha ? '✓' : n}</b>
      <div><h4 className="td-gr">{enNuevo(x.t)}</h4>{tag ? <em>{tag}</em> : null}{x.d ? <p>{enNuevo(x.d)}</p> : null}{x.hecha ? <span className="td-ocu">Hecha</span> : <Barra x={x} />}</div>
      <span className="pz-xp"><b>+{xp(x.xp)}</b> XP</span>
    </li>
  );
}

export function Tareas({ M, ir }) {
  const { P, cfg, miembro, ahora, doble, tiene } = M;
  const hoy = miembro ? (P.hoy && P.hoy.tareas) || [] : sin(cfg.diarias, cfg.por_dia || 2);
  const semana = miembro ? (P.semana && P.semana.tareas) || [] : sin(cfg.semanales);
  const temporada = miembro ? P.temporada || [] : sin(cfg.temporada);
  const gracia = miembro && P.gracia ? P.gracia.tareas || [] : [];
  const extra = miembro ? [].concat((P.especiales || []).filter((x) => !x.ini || x.ini <= ahora).map((x) => [x, x.fin > ahora ? 'Especial, quedan ' + falta(x.fin - ahora) : 'Especial']),
    (P.bienvenida || []).filter((x) => !x.hecha).map((x) => [x, 'Para empezar'])) : [];
  if (!hoy.length && !semana.length && !temporada.length) return null;
  const finHoy = P && P.hoy ? P.hoy.fin : 0, finSem = P && P.semana ? P.semana.fin : 0;
  // la que tienes más cerca de la semana: va destacada
  const cerca = miembro ? semana.filter((x) => !x.hecha).sort((a, b) => (b.lleva || 0) / (b.meta || 1) - (a.lleva || 0) / (a.meta || 1))[0] : null;
  return (
    <section {...ver('tareas')} className="pz-ta" id="pz-tareas" aria-labelledby="pz-t1"><div className="td-an">
      <div className="pz-tt"><h2 className="td-gr" id="pz-t1">Tareas para subir</h2>
        <p>Se cumplen solas y suben tu Pase. Para subir en el Ranking están las <button type="button" className="td-lk" onClick={() => ir('ranking/misiones')}>Misiones</button>.
          {doble ? <b className="pz-do"> Ahora valen por {String(doble[2]).replace('.', ',')}.</b> : null}{tiene ? <b className="pz-do"> Con Premium te dan {P.boost || 20} % más de XP.</b> : null}</p></div>
      {extra.length ? <ol className="pz-tl pz-te">{extra.map((e, i) => <Tarea key={'e' + e[0].id} x={e[0]} n={i + 1} tag={e[1]} />)}</ol> : null}
      {hoy.length ? (
        <div className="pz-tb pz-th">
          <div className="pz-tc"><h3 className="td-gr">Hoy</h3><p>{miembro ? hechas(hoy) + ' de ' + hoy.length + '. ' : ''}{finHoy ? 'Cambian en ' + falta(finHoy - ahora) + '.' : 'Cambian a medianoche, hora del este.'}</p></div>
          <ol className="pz-tl">{hoy.map((x, i) => <Tarea key={x.id} x={x} n={i + 1} />)}</ol>
        </div>
      ) : null}
      {semana.length || gracia.length ? (
        <div className="pz-tb pz-ts">
          <div className="pz-tc"><h3 className="td-gr">Esta semana</h3><p>{miembro ? hechas(semana) + ' de ' + semana.length + '. ' : ''}{finSem ? 'Cambian en ' + falta(finSem - ahora) + '.' : 'Cambian cada lunes.'}</p></div>
          {cerca ? (
            <div className="pz-tk"><span>La que tienes más cerca</span><h4 className="td-gr">{enNuevo(cerca.t)}</h4>{cerca.d ? <p>{enNuevo(cerca.d)}</p> : null}<Barra x={cerca} />
              <b className="pz-xp"><b>+{xp(cerca.xp)}</b> XP</b></div>
          ) : null}
          <ol className="pz-tl">{gracia.map((x, i) => <Tarea key={'g' + x.id} x={x} n={i + 1} tag="De la semana pasada" />)}
            {semana.filter((x) => x !== cerca).map((x, i) => <Tarea key={x.id} x={x} n={i + 1 + (cerca ? 1 : 0)} />)}</ol>
        </div>
      ) : null}
      {temporada.length ? (
        <div className="pz-tb pz-tm">
          <div className="pz-tc"><h3 className="td-gr">Toda la temporada</h3><p>{miembro ? hechas(temporada) + ' de ' + temporada.length + '. ' : ''}En cualquier orden.</p></div>
          <ol className="pz-tl pz-t3">{temporada.map((x, i) => <Tarea key={x.id} x={x} n={i + 1} />)}</ol>
        </div>
      ) : null}
    </div></section>
  );
}
