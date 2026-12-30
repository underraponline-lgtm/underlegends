// 🎓 EL EXAMEN DE LOS PROBADORES, en «Gente → Probadores» (30/12/2026). Dlx: «al finalizar, para que obtengan el pase, la página les va a
// tomar como un examen… los que lo pasan obtienen el pase ahí mismo». Las reglas son de bot/examen_probadores.js.
//
// 🔒 LAS PREGUNTAS NO VAN EN EL REPO, que es público: se escriben o se pegan aquí y viven en el servidor.
// 🔌 Prenderlo reparte Pases Premium: sólo Dlx. Las preguntas las puede escribir también un admin.
import { useRef, useState } from 'react';
import { useNoBaja } from '../alto.jsx';
import { Bt, Caja, Fila, Sel, Sw, mil, pl, useDosToques } from './dash_nucleo.jsx';
import { Ventana } from './dash_consola.jsx';
import { leerPegado, limpias, queFalta, sumar } from './dash_examen_util.js';

const POR = 6, LETRA = ['A', 'B', 'C', 'D', 'E'];
const EJEMPLO = 'Aquí va la pregunta\n* La respuesta correcta\n- Otra respuesta\n- Otra más\n\nAquí va la siguiente\n- Una respuesta\n* La correcta';
//: los otros premios: la llave del ajuste, el nombre y qué trae
const OTROS = [['baul', 'Baúl', 'También a quien gana el Pase'], ['nido', 'Nido', 'Para quien no llega al Baúl'], ['drop', 'Star Dragon', 'Para quien no llega al Nido']];
const hasta = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => [String(a + i), String(a + i)]);

/** Una pregunta: su texto, sus respuestas y cuál es la buena */
function Una({ p, i, ocup, guardar, quitar }) {
  const [x, setX] = useState({ t: p.t, ops: p.ops, b: p.b }), [ya, setYa] = useState(false), [seg, dos] = useDosToques(), q = queFalta(x);
  const op = (k, v) => setX({ ...x, ops: x.ops.map((o, j) => (j === k ? v : o)) });
  const saca = (k) => setX({ ...x, ops: x.ops.filter((_, j) => j !== k), b: x.b === k ? -1 : x.b > k ? x.b - 1 : x.b });
  return (
    <form className="dx-u" onSubmit={(e) => { e.preventDefault(); setYa(true); if (!q) guardar(x); }}>
      <label className="sf-in2"><span>La pregunta</span><textarea className="sf-tx" rows={2} maxLength={160} value={x.t} onChange={(e) => setX({ ...x, t: e.target.value })} /></label>
      <fieldset className="dx-o"><legend>Las respuestas. Marca la correcta</legend>
        {x.ops.map((o, k) => <div key={k} className={x.b === k ? 'si' : undefined}>{/* eslint-disable-line react/no-array-index-key */}
          <label className="dx-r"><input type="radio" name="dx-b" checked={x.b === k} onChange={() => setX({ ...x, b: k })} aria-label={'La correcta es la ' + LETRA[k]} /><b aria-hidden="true">{LETRA[k]}</b></label>
          <input type="text" value={o} maxLength={90} aria-label={'Respuesta ' + LETRA[k]} onChange={(e) => op(k, e.target.value)} />
          <Bt k="f" disabled={x.ops.length < 3} aria-label={'Quitar la respuesta ' + LETRA[k]} onClick={() => saca(k)}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg></Bt></div>)}
        <Bt k="l" disabled={x.ops.length >= 5} onClick={() => setX({ ...x, ops: [...x.ops, ''] })}>Añadir otra respuesta</Bt></fieldset>
      <p className="dx-q" role="status">{ya && q ? <em className="fu">{q}</em> : 'A cada quien le salen en otro orden.'}</p>
      <div className="sf-bs"><button type="submit" className="sf-b v" disabled={ocup}>Guardar</button>
        {i < 0 ? null : <Bt k={seg === 'q' ? 'f m' : 'f'} disabled={ocup} onClick={() => dos('q', quitar)}>{seg === 'q' ? '¿Seguro?' : 'Quitar la pregunta'}</Bt>}</div>
    </form>
  );
}

/** Un día: el que abre, o el último. Escribiendo el año a mano, el campo pasa por 0002, 0020 y 0202: se guarda sólo de hoy en adelante, o vacío */
export function Dia({ v, hoy, ocup, pon, et }) {
  const [x, setX] = useState(v);
  return <input type="date" className="dx-dia" aria-label={et} min={hoy} value={x} disabled={ocup} onChange={(e) => { const n = e.target.value; setX(n); if (n !== v && (!n || n >= hoy)) pon(n); }} />;
}

/** Varias de una vez, pegadas de un texto */
function Pegar({ hay, max, ocup, guardar }) {
  const [t, setT] = useState(''), { xs, mal } = leerPegado(t), j = sumar(hay, xs), pasa = j.xs.length > max;
  return (
    <form className="dx-u" onSubmit={(e) => { e.preventDefault(); if (xs.length && !pasa) guardar(j); }}>
      <p>La pregunta en un renglón y debajo sus respuestas: la correcta con *, las demás con un guion.</p>
      <label className="sf-in2"><span className="ocu">Las preguntas</span><textarea className="sf-tx dx-p" value={t} placeholder={EJEMPLO} onChange={(e) => setT(e.target.value)} /></label>
      <div className="dx-l" role="status">{!t.trim() ? <p>Lo que pegues se revisa aquí antes de guardarse.</p> : <>
        <p><b>{pasa ? 'No caben: son ' + max + ' como mucho.' : xs.length ? pl(xs.length, 'pregunta lista', 'preguntas listas') + (j.cambian ? '. ' + (j.cambian === 1 ? 'Una reemplaza' : j.cambian + ' reemplazan') + ' a la que ya estaba' : '') + '.' : 'Ninguna lista todavía.'}</b></p>
        {mal.length ? <ul>{mal.slice(0, 4).map((m) => <li key={m.i}><em className="fu">La {m.i}: {m.q}</em> {m.t.slice(0, 60)}</li>)}{mal.length > 4 ? <li>Y {mal.length - 4} más.</li> : null}</ul> : null}</>}</div>
      <div className="sf-bs"><button type="submit" className="sf-b v" disabled={ocup || !xs.length || pasa}>{xs.length > 1 ? 'Guardar las ' + xs.length : 'Guardar'}</button></div>
    </form>
  );
}

export default function Examen({ d, hacer, ocup }) {
  const x = d.examen, P = x.preguntas, [ab, setAb] = useState(null), [pg, setPg] = useState(0), [mal, setMal] = useState('');
  const pags = Math.max(1, Math.ceil(P.length / POR)), en = Math.min(pg, pags - 1), faltan = Math.max(0, x.n - P.length);
  const lista = useRef(null);
  useNoBaja(lista, en); // la última página tiene menos: los botones no se corren
  const manda = (examen, t, bien) => hacer({ op: 'examen', examen }, t, bien, setMal), abre = (q) => { setMal(''); setAb(q); };
  const guardar = (xs, t) => manda({ preguntas: limpias(xs) }, t, () => setAb(null));
  // la que casi todos fallan está mal escrita o la página no lo deja claro: es lo que hay que mirar
  const dura = (p) => p.veces >= 3 && p.mal / p.veces >= 0.6, inv = d.gente.some((p) => p.e === 'invitado');
  return (
    <Caja t="El examen">
      <p>Al terminar las tareas, la página les pregunta sobre lo que vieron. Quien pasa recibe un Premium en su Inventario en ese momento, sin que tú hagas nada.</p>
      <ul className="sf-aj">
        <Fila t={x.si ? 'Prendido' : 'Apagado'} d={faltan ? 'Para prenderlo ' + (faltan === 1 ? 'falta una pregunta' : 'faltan ' + faltan + ' preguntas') : !d.todo ? 'Lo prende Dlx' : x.si ? 'Lo rinde quien termine sus tareas' : inv ? 'Préndelo antes de copiar las invitaciones: la invitación cambia' : 'Al terminar, les toca el Pase y se lo das tú'}>
          <Sw on={!!x.si} t="Tomar el examen" ocup={ocup || !d.todo || (!x.si && faltan > 0)} pon={(si) => manda({ si }, si ? 'Listo: el examen está prendido.' : 'Listo: el examen está apagado.')} /></Fila>
        <Fila t="El día que abre" d={x.abre ? 'Desde las 12 AM, hora del este' : 'Sin día: apenas terminen sus tareas'}>
          <Dia et="El día que abre" v={x.abre || ''} hoy={d.hoy} ocup={ocup} pon={(v) => manda({ abre: v }, v ? 'Listo, abre ese día.' : 'Listo, sin día.')} /></Fila>
        <Fila t="El último día" d={x.cierra ? 'Hasta las 11:59 PM, hora del este' : 'Sin día: unos días después de su turno'}>
          <Dia et="El último día para rendirlo" v={x.cierra || ''} hoy={d.hoy} ocup={ocup} pon={(v) => manda({ cierra: v }, v ? 'Listo, ese es el último día.' : 'Listo, sin último día.')} /></Fila>
        <Fila t="Cuántas le tocan a cada quien" d={P.length > x.n ? 'Al azar, de las ' + P.length + ' que hay' : 'Las mismas para todos: con más guardadas, cambian'}>
          <Sel v={String(x.n)} t="Cuántas le tocan a cada quien" ocup={ocup} op={hasta(3, 20)} pon={(v) => manda({ n: Number(v), ...(x.pasa > v ? { pasa: Number(v) } : {}), ...(['baul', 'nido', 'drop'].reduce((o, k) => (x[k] > v ? { ...o, [k]: Number(v) } : o), {})) }, 'Listo, ahora son ' + v + '.')} /></Fila>
        <Fila t="Con cuántas ganan el Pase Premium" d={'Tienen ' + x.de + ' intentos, uno por día'}>
          <Sel v={String(x.pasa)} t="Con cuántas ganan el Pase Premium" ocup={ocup} op={hasta(1, x.n)} pon={(v) => manda({ pasa: Number(v) }, 'Listo, se pasa con ' + v + '.')} /></Fila>
        {OTROS.map(([k, n, d]) => <Fila key={k} t={'Con cuántas ganan un ' + n} d={x[k] ? d : 'No se da ninguno'}>
          <Sel v={String(x[k] || 0)} t={'Con cuántas ganan un ' + n} ocup={ocup} op={[['0', 'No dar'], ...hasta(1, x.n)]} pon={(v) => manda({ [k]: Number(v) }, Number(v) ? 'Listo, el ' + n + ' es con ' + v + '.' : 'Listo, ya no se da un ' + n + '.')} /></Fila>)}
        <Fila t="Cuántos Puntos por entregarlo" d={x.puntos ? 'Si no llegan a ningún otro premio' : 'Quien no llega a un premio no se lleva nada'}>
          <Sel v={String(x.puntos || 0)} t="Cuántos Puntos por entregarlo" ocup={ocup} op={[['0', 'No dar'], ...[250, 500, 1000, 2000].concat([250, 500, 1000, 2000, 0].includes(x.puntos) ? [] : [x.puntos]).map((v) => [String(v), mil(v)])]} pon={(v) => manda({ puntos: Number(v) }, Number(v) ? 'Listo, son ' + mil(Number(v)) + ' Puntos.' : 'Listo, ya no se dan Puntos.')} /></Fila>
      </ul>
      <h4>{P.length ? pl(P.length, 'pregunta', 'preguntas') : 'Todavía no hay preguntas'}</h4>
      {P.length ? <ol className="sf-fs dx-ls" ref={lista} start={en * POR + 1}>{P.slice(en * POR, en * POR + POR).map((p, k) => { const i = en * POR + k; return (
        <li key={p.id}><strong className="gr">{i + 1}</strong><div><b>{p.t}</b><span>{p.ops[p.b]}{p.s ? ', ' + p.s + ' s' : ''}{p.veces ? <>{'. '}{dura(p) ? <em className="fu">La fallaron {p.mal} de {p.veces}: revísala</em> : p.mal ? 'La fallaron ' + p.mal + ' de ' + p.veces : 'Todos la acertaron'}</> : ''}</span></div><Bt k="f" aria-label={'Cambiar la pregunta ' + (i + 1)} onClick={() => abre({ i })}>Cambiar</Bt></li>); })}</ol> : null}
      <div className="sf-bs dx-b"><Bt k={P.length ? 'f' : 'v'} disabled={P.length >= x.max} onClick={() => abre({ i: 'p' })}>Pegar varias</Bt><Bt k="f" disabled={P.length >= x.max} onClick={() => abre({ i: -1 })}>Escribir una</Bt>
        {pags > 1 ? <span className="dx-pg"><Bt k="f" disabled={!en} aria-label="Preguntas anteriores" onClick={() => setPg(en - 1)}>‹</Bt><span>{en + 1} de {pags}</span><Bt k="f" disabled={en >= pags - 1} aria-label="Más preguntas" onClick={() => setPg(en + 1)}>›</Bt></span> : null}</div>
      {ab ? <div className="dhc dd-ven dx-v"><Ventana t={ab.i === 'p' ? 'Pegar varias' : ab.i < 0 ? 'Una pregunta nueva' : 'La pregunta ' + (ab.i + 1)} cerrar={() => setAb(null)}>
        {mal ? <p role="alert"><em className="fu">{mal}</em></p> : null}
        {ab.i === 'p' ? <Pegar hay={P} max={x.max} ocup={ocup} guardar={(j) => guardar(j.xs, j.entran ? j.entran === 1 ? 'Listo, entró una pregunta.' : 'Listo, entraron ' + j.entran + ' preguntas.' : 'Listo, quedaron cambiadas.')} />
          : <Una key={ab.i} p={P[ab.i] || { t: '', ops: ['', '', '', ''], b: -1 }} i={ab.i} ocup={ocup} guardar={(y) => guardar(ab.i < 0 ? [...P, y] : P.map((p, k) => (k === ab.i ? { ...p, ...y } : p)), 'Listo, la pregunta quedó guardada.')}
            quitar={() => guardar(P.filter((_, k) => k !== ab.i), 'Listo, la pregunta se fue.')} />}</Ventana></div> : null}
    </Caja>
  );
}
