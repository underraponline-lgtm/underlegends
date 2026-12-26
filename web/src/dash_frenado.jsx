// 🧊 LOS QUE SE FRENARON, en el Dashboard → Pendientes (26/12/2026). Dlx: «Si dale», al aviso cuando un organizador se frena. Quien
// publicaba llaves seguido, o un servidor donde entraban seguido, y lleva un silencio que no es lo suyo. La regla, el tope de dos por
// semana y los mensajes: bot/frenado.py; la lista y «Ya le escribí»: bot/frenado.js.
// ⚠️ Se sabe quién SUBIÓ la llave, no quién organizó: los textos dicen «publicaba las llaves de…». 🔴 El bot no le escribe a nadie.
import { useState } from 'react';
import { limpio, num, siglaDe } from './liga.js';

const dia = (s) => new Intl.DateTimeFormat('es', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(new Date(s + 'T12:00:00Z'));
const cuantas = (n, uno, varios) => num(n) + ' ' + (n === 1 ? uno : varios);
const lista = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1]);
const quienEs = (x) => (x.n ? limpio(x.n) : siglaDe(x.sv));

// el renglón de la bandeja: `[título, abajo]`
export const lineaFreno = (x) => (x.t === 's'
  ? [siglaDe(x.sv) + ', ' + cuantas(x.lleva, 'día', 'días') + ' sin llaves', 'antes entraba una cada ' + cuantas(Math.max(1, x.ritmo), 'día', 'días')]
  : [limpio(x.n) + ', ' + cuantas(x.lleva, 'día', 'días') + ' sin publicar llaves', siglaDe(x.sv) + ' · antes subía una cada ' + cuantas(Math.max(1, x.ritmo), 'día', 'días')]);

const mandar = (cuerpo) => fetch('/api/avisos/dueno/frenado', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
  body: JSON.stringify(cuerpo) }).then(async (r) => ({ r, j: await r.json().catch(() => ({})) }));
const error = (j, r) => (j.error === 'no' ? 'No tienes permiso.' : j.error === 'no_esta' ? 'Ese aviso ya no está: recarga la página.' : 'No pude: ' + (j.error || r.status));

export function DetalleFreno({ x, alCambiar }) {
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  const sv = siglaDe(x.sv);
  const escribi = () => {
    setOcup(true); setMsg('');
    mandar({ i: x.i }).then(({ r, j }) => { if (r.ok && j.frenado) alCambiar(j.frenado); else { setOcup(false); setMsg(error(j, r)); } })
      .catch(() => { setOcup(false); setMsg('No pude: la red.'); });
  };
  const copiar = async () => {
    try { await navigator.clipboard.writeText(x.msg); setMsg('Copiado. Cámbiale lo que quieras antes de mandarlo.'); } catch (e) { setMsg('No pude copiarlo: selecciona el mensaje y cópialo a mano.'); }
  };
  const filas = [
    ['La última llave', dia(x.ult) + ', hace ' + cuantas(x.lleva, 'día', 'días')],
    ['Antes', (x.t === 's' ? 'entraba una cada ' : 'subía una cada ') + cuantas(Math.max(1, x.ritmo), 'día', 'días')],
    ['Cuánto era', cuantas(x.peso, 'llave', 'llaves') + ' en los 60 días de antes' + (x.t === 'p' && x.de_sv > x.en_sv ? ' (' + num(x.en_sv) + ' de las ' + num(x.de_sv) + ' de ' + sv + ' que se sabe quién subió)' : '')],
    x.otros.length ? ['También en', lista(x.otros.map(siglaDe))] : null,
    x.t === 's' && x.n ? ['Quién las subía', limpio(x.n) + ', ' + num(x.en_sv) + ' de las ' + num(x.de_sv) + ' que se sabe'] : null,
    x.u ? ['En Discord', '@' + x.u] : null,
  ].filter(Boolean);
  return (
    <>
      <p className="dz-dt-tx">{x.t === 's'
        ? <>En <b>{sv}</b> entraban llaves seguido y ya lleva más silencio de lo normal.</>
        : <><b>{limpio(x.n)}</b> publicaba las llaves de <b>{sv}</b> y lleva más silencio que en sus pausas de antes. {x.paro.length
          ? <>Desde entonces tampoco entran llaves {x.paro.join() === x.sv ? 'ahí' : <>de <b>{lista(x.paro.map(siglaDe))}</b></>}. </> : null}Se sabe que las subía, no que las organizara.</>}</p>
      <dl className="dz-dl">{filas.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <blockquote className="dz-cita">{x.msg}</blockquote>
      <div className="dz-acc">
        <button type="button" className="btn verde" onClick={copiar}>Copiar mensaje</button>
        <button type="button" className="btn borde2" disabled={ocup} onClick={escribi}>Ya le escribí</button>
      </div>
      <p className="dz-dt-tx">El bot no le manda nada: le escribes tú. Con «Ya le escribí», sale de la lista, y sólo vuelve a salir si publica de nuevo y se frena otra vez.</p>
      {msg ? <p className="dz-dt-msg" role="status">{msg}</p> : null}
    </>
  );
}

// abajo de la bandeja, con el filtro «Se frenaron»: si escribirles sirve, quién volvió y a quién se le escribió (con deshacer)
export function FrenoNumeros({ F, alCambiar }) {
  const [msg, setMsg] = useState('');
  if (!F) return <p className="db-tx">Todavía no llegó la lista: la manda el ciclo en su próxima vuelta.</p>;
  const { escritos, volvieron, sin, solos } = F.num;
  const deshacer = (i) => {
    setMsg('');
    mandar({ i, no: true }).then(({ r, j }) => { if (r.ok && j.frenado) alCambiar(j.frenado); else setMsg(error(j, r)); }).catch(() => setMsg('No pude: la red.'));
  };
  return (
    <div className="dz-freno">
      <h4 className="dz-org-h">¿Sirve escribirles?</h4>
      <p className="db-tx">{escritos + sin === 0 ? 'Todavía no hay avisos para contar.' : <>
        Les escribieron a <b>{num(escritos)}</b> y {volvieron === 1 ? 'volvió' : 'volvieron'} <b>{num(volvieron)}</b>. De {sin === 1 ? 'el otro' : 'los otros'} <b>{num(sin)}</b>, {solos === 1 ? 'volvió solo' : 'volvieron solos'} <b>{num(solos)}</b>.</>}</p>
      {F.volv.length ? <><h4 className="dz-org-h">Volvieron</h4>
        <ul className="dz-lista">{F.volv.map((x, i) => (
          <li key={i}><span>{quienEs(x)}{x.esc ? null : <small> sin que le escribieran</small>}</span><b>{x.dias ? cuantas(x.dias, 'día', 'días') + ' después del aviso' : 'el mismo día del aviso'}</b></li>
        ))}</ul></> : null}
      {F.esc.length ? <><h4 className="dz-org-h">Ya les escribieron</h4>
        <ul className="dz-lista">{F.esc.map((x) => (
          <li key={x.i}><span>{quienEs(x)}{x.por ? <small> · {x.por}</small> : null}</span><button type="button" className="dz-lnk dz-freno-des" onClick={() => deshacer(x.i)}>Deshacer</button></li>
        ))}</ul></> : null}
      {msg ? <p className="dz-dt-msg" role="alert">{msg}</p> : null}
      <p className="db-tx"><small>Se compara a cada quien con su propio ritmo. Salen dos por semana como mucho, primero quien más llaves subía.</small></p>
    </div>
  );
}
