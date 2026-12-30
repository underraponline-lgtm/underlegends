// 📋 QUÉ TE PARECIÓ LA PÁGINA, ANTES DEL EXAMEN. Dlx, 30/12/2026: «antes del examen que haya como un formulario de preguntas, o sea, qué te ha
// gustado, todo eso, y luego el examen al final». Va en la misma ventana del examen (examen.jsx), una pregunta por pantalla, casi todo tocando.
// Las preguntas llegan del servidor (`ex.enc`, bot/encuesta_probadores.js): aquí sólo se dibujan. Lo marcado queda en este aparato hasta que
// se manda, así que cerrar la ventana no pierde nada.
import { useEffect, useState } from 'react';
import { Boton } from './piezas.jsx';

const LLAVE = 'lg:ex-enc';
const leer = (c) => { try { const x = JSON.parse(localStorage.getItem(LLAVE) || 'null'); return x && x.c === c ? x : null; } catch (e) { return null; } };
const poner = (x) => { try { if (x) localStorage.setItem(LLAVE, JSON.stringify(x)); else localStorage.removeItem(LLAVE); } catch (e) { /* sin almacenamiento: vuelve a empezar */ } };

/** Lo que va en la ventana (`{k, paso, pre, titulo, v, p, h}`), o `null` sin formulario. `manda(r)` cumple con `true` si llegó */
export function useEncuesta({ enc, cuenta, manda, mal, Numero, Rayas }) {
  const [r, setR] = useState({}), [i, setI] = useState(0), [va, setVa] = useState(false);
  useEffect(() => { const x = leer(cuenta); setR((x && x.r) || {}); setI((x && x.i) || 0); }, [cuenta]);
  if (!enc || !enc.length) return null;
  const n = enc.length, j = Math.min(i, n - 1), q = enc[j], ult = j === n - 1, tengo = r[q.id] || (q.txt ? '' : []);
  const pon = (y, k = j) => { setR(y); setI(k); poner({ c: cuenta, r: y, i: k }); };
  const marca = (id) => {
    if (q.max === 1) { pon({ ...r, [q.id]: [id] }); return; }
    const sin = tengo.filter((x) => x !== id);
    pon({ ...r, [q.id]: sin.length < tengo.length ? sin : id === q.solo ? [id] : [...sin.filter((x) => x !== q.solo), id].slice(0, q.max) });
  };
  const sigue = async () => {
    if (!ult) { pon(r, j + 1); return; }
    if (va) return;
    setVa(true);
    const bien = await manda(Object.assign({}, ...enc.map((x) => ({ [x.id]: r[x.id] || (x.txt ? '' : []) }))));
    setVa(false);
    if (bien) poner(null);
  };
  const lleno = q.max > 1 && tengo.length >= q.max;
  return { k: 'v', paso: 'enc' + j, pre: 1, cl: 'enc', titulo: q.t, v: <><Numero a={j + 1} pie={'de ' + n} /><Rayas n={n} i={j} /></>,
    p: <><Boton chico tono={ult ? 'v' : 'b'} cargando={va} disabled={!q.txt && !tengo.length} onClick={sigue}>{ult ? 'Ir al examen' : 'Siguiente'}</Boton>
      {j ? <button type="button" className="lk" onClick={() => pon(r, j - 1)}>Atrás</button> : null}
      <p className={mal ? 'ex-mal' : undefined} role={mal ? 'alert' : undefined}>{mal}</p></>,
    h: <><p className="ex-pi">{j ? q.p : 'Primero, tu opinión: no cuenta para el examen. ' + q.p}</p>{q.txt
      ? <textarea key={q.id} className="ex-tx" aria-label={q.t} maxLength={400} value={tengo} onChange={(e) => pon({ ...r, [q.id]: e.target.value })} />
      : <div key={q.id} className={'ex-op ex-en' + (q.ops.length > 4 ? ' dos' : '')} role={q.max === 1 ? 'radiogroup' : 'group'} aria-label={q.t}>{q.ops.map(([id, t]) => { const si = tengo.includes(id); return (
        <label key={id} className={si ? 'si' : lleno && id !== q.solo ? 'no' : undefined}><input type={q.max === 1 ? 'radio' : 'checkbox'} name={'enc-' + q.id} checked={si} disabled={!si && lleno && id !== q.solo} onChange={() => marca(id)} /><i aria-hidden="true" /><span>{t}</span></label>); })}</div>}</> };
}
