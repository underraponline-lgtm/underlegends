// 👣 QUÉ LLEVA A QUÉ (25/12/2026, Dlx: «necesitamos traquear todo, toda acción que lleve a otra acción, correlación»). Lo que
// guarda bot/pasos.js, leído en cuatro preguntas: de dónde llegan y qué hacen, qué hacen después de cada cosa, qué va junto
// con competir o verificarse, y si los Drops del chat y los avisos hacen algo. SÓLO DLX (`/avisos/dueno-pasos`).
// ⚠️ «Va junto» se dice así y no «hace que»: quien vota también es quien más compite.
import { useEffect, useState } from 'react';

const pedir = (cuerpo) => fetch('/api/avisos/dueno-pasos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo || {}) })
  .then((r) => (r.ok ? r.json() : null)).catch(() => null);
const num = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const pc = (n) => String(n).replace('.', ',') + ' %';
const DC = { 'btn dc': 'Reclama el Drop del chat', 'btn du': 'Primer toque del Drop del chat', 'btn dt toque 1': 'Toque 1 del Drop', 'btn dt toque 2': 'Toque 2 del Drop',
  'btn dt toque 3': 'Toque 3 del Drop', 'btn dt toque 4': 'Toque 4 del Drop', 'btn dt abrir': 'Abre el Drop', 'btn dd': 'Pide abrir un Drop' };
const AVISO = { dia: 'Su drop del día', drop: 'Un Drop', racha: 'La racha', gano: 'Su resultado', premio: 'Un premio' };

/** El nombre de un paso, dicho para leerse */
export function nombrePaso(k, A) {
  const i = String(k).indexOf(':');
  const s = i < 0 ? 'otra' : k.slice(0, i), e = i < 0 ? k : k.slice(i + 1);
  if (s === 'llega') return e.startsWith('dc-') ? 'Llega desde Discord: «' + e.slice(3).replace(/-/g, ' ') + '»' : e === 'directo' ? 'Llega directo' : 'Llega desde ' + e;
  if (s === 'cuenta' && e.startsWith('· entra')) return 'Entra con su cuenta';
  if (s === 'discord') return DC[e] || (e.startsWith('cmd ') ? '/' + e.slice(4) : A.nombreAccion(e.replace(/^(btn|mod) /, '$1:')).replace(/^(btn|mod):/, 'Discord: '));
  if (e === '· abre') return 'Abre ' + A.nombreSecc(s);
  return A.nombreSecc(s) + ' · ' + e;
}

function Llegan({ xs, A }) {
  if (!xs.length) return <p className="pronto-p">Todavía no llegó nadie desde que se guarda.</p>;
  return (
    <div className="cm-t" role="table" aria-label="De dónde llegan">
      <div className="cm-f cm-cab" role="row"><span role="columnheader">De dónde</span><span role="columnheader">Visitas</span><span role="columnheader">Siguió</span><span role="columnheader">Con cuenta</span><span role="columnheader">Drop</span></div>
      {xs.slice(0, 15).map((x) => (
        <div className="cm-f" role="row" key={x.de}><b role="cell">{nombrePaso('llega:' + x.de, A).replace(/^Llega (desde )?/, '')}</b>
          <span role="cell">{num(x.n)}</span><span role="cell">{pc(x.sigue)}</span><span role="cell">{pc(x.cuenta)}</span><span role="cell">{pc(x.drop)}</span></div>
      ))}
    </div>
  );
}

function Despues({ xs, A }) {
  const [k, setK] = useState('');
  if (!xs.length) return <p className="pronto-p">Todavía no hay pasos guardados.</p>;
  const x = xs.find((y) => y.que === k) || xs[0];
  return (
    <div className="cm-d">
      <label className="cm-sel"><span>Después de</span>
        <select value={x.que} onChange={(e) => setK(e.target.value)}>{xs.map((y) => <option key={y.que} value={y.que}>{nombrePaso(y.que, A)} ({num(y.personas)})</option>)}</select></label>
      <ol className="cm-v">
        {x.va.map(([q, n, p]) => <li key={q}><span>{nombrePaso(q, A)}</span><i aria-hidden="true"><u style={{ width: p + '%' }} /></i><b>{pc(p)}</b></li>)}
        <li className="fin"><span>Se va</span><i aria-hidden="true"><u style={{ width: x.fin_p + '%' }} /></i><b>{pc(x.fin_p)}</b></li>
      </ol>
      <p className="nc-p">{num(x.personas)} {x.personas === 1 ? 'persona o pestaña' : 'personas o pestañas'}, {num(x.n)} {x.n === 1 ? 'vez' : 'veces'} en 7 días.</p>
    </div>
  );
}

function Junto({ ms, dias, A }) {
  const [m, setM] = useState((ms[0] || {}).meta);
  const x = ms.find((y) => y.meta === m) || ms[0];
  if (!x) return null;
  const nombre = (q) => (q === 'hecho:compitio' ? 'Competir' : q === 'hecho:verifico' ? 'Verificarse' : A.nombreAccion(q));
  const fila = (y) => (
    <div className="cm-f j" role="row" key={y.que}><b role="cell">{nombre(y.que)}<small>{num(y.personas)} personas · {/^web:/.test(y.que) ? 'en la página' : /^hecho:/.test(y.que) ? 'confirmado' : 'en Discord'}</small></b>
      <span role="cell">{pc(y.si)}</span><span role="cell">{pc(y.no)}</span></div>
  );
  return (
    <div className="cm-j">
      <div className="aq-tabs" role="tablist" aria-label="Qué se busca">{ms.map((y) => (
        <button key={y.meta} type="button" role="tab" aria-selected={y.meta === x.meta} onClick={() => setM(y.meta)}>{y.nombre}</button>))}</div>
      {x.mas.length || x.menos.length ? (
        <div className="cm-t" role="table" aria-label={'Qué va junto con ' + x.nombre}>
          <div className="cm-f j cm-cab" role="row"><span role="columnheader">Quien hizo esto</span><span role="columnheader">Lo logró</span><span role="columnheader">Quien no</span></div>
          {x.mas.map(fila)}
        </div>
      ) : <p className="pronto-p">Todavía falta gente para compararlo: se piden 10 de cada lado.</p>}
      <p className="nc-p">De los últimos {dias} días. «Lo logró»: qué parte lo hizo en los 7 días siguientes. Van juntos; eso no prueba que uno cause el otro.</p>
    </div>
  );
}

function Hacen({ chat, avisos }) {
  const c = chat;
  const pasos = c ? [['Cayeron', c.cayeron], ['Reclamados', c.reclamados], ['Abiertos', c.abiertos], ['Entraron a la página', c.pagina], ['Hicieron otra cosa', c.siguieron], ['Se verificaron', c.verificaron], ['Compitieron', c.compitieron]] : [];
  const tope = Math.max(1, ...pasos.map((p) => p[1] || 0));
  return (
    <div className="cm-2">
      {c ? <div><h4 className="nc-t">Los Drops de los chats · 35 días</h4>
        <ol className="cm-v">{pasos.map(([t, n]) => <li key={t}><span>{t}</span><i aria-hidden="true"><u style={{ width: ((100 * (n || 0)) / tope).toFixed(1) + '%' }} /></i><b>{num(n)}</b></li>)}</ol>
        <p className="nc-p">La página y lo que hicieron después se saben desde el 25/12.</p></div> : null}
      <div><h4 className="nc-t">Después de un aviso en su hilo</h4>
        {(avisos || []).length ? <ol className="cm-v">{avisos.slice(0, 10).map((a) => <li key={a.tipo}><span>{AVISO[a.tipo] || a.tipo} <small>{num(a.n)}</small></span><i aria-hidden="true"><u style={{ width: a.hizo + '%' }} /></i><b>{pc(a.hizo)}</b></li>)}</ol>
          : <p className="pronto-p">Sale mañana: se espera un día entero para ver qué hizo cada uno.</p>}
        <p className="nc-p">Qué parte hizo algo en las 24 horas siguientes.</p></div>
    </div>
  );
}

/** Las cuatro preguntas. `A`: `{nombreAccion, nombreSecc, corto}` del Dashboard */
export function QueLleva({ A }) {
  const [r, setR] = useState(null);
  useEffect(() => { let v = true; pedir().then((x) => { if (v) setR(x || false); }); return () => { v = false; }; }, []);
  if (r === null) return <p className="pronto-p">Buscando…</p>;
  if (!r || !r.ok) return <p className="pronto-p">No llegó. Recarga en un momento.</p>;
  const c = r.camino;
  return (
    <div className="cm">
      <p className="db-tx"><b>{num(c.pasos)}</b> pasos en 7 días, de <b>{num(c.personas)}</b> personas con cuenta y <b>{num(c.sin_cuenta)}</b> pestañas sin cuenta.</p>
      <h4 className="nc-t">De dónde llegan y qué hacen</h4><Llegan xs={c.llegan} A={A} />
      <h4 className="nc-t">Qué hacen justo después</h4><Despues xs={c.siguen} A={A} />
      <h4 className="nc-t">Qué va junto con cada meta</h4><Junto ms={r.junto} dias={r.junto_dias} A={A} />
      <Hacen chat={r.chat} avisos={r.avisos} />
    </div>
  );
}

/** El camino de una persona, debajo de su fila */
export function CaminoDe({ quien, A }) {
  const [r, setR] = useState(null);
  useEffect(() => { let v = true; pedir({ quien }).then((x) => { if (v) setR(x || false); }); return () => { v = false; }; }, [quien]);
  if (r === null) return <p className="pronto-p">Buscando…</p>;
  if (!r || !r.ok) return <p className="pronto-p">No llegó. Prueba de nuevo.</p>;
  const hora = (t) => new Date(t).toLocaleString('es', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', hour12: true });
  const dias = [];
  for (const p of r.pasos.slice(0, 120)) { if (!dias.length || dias[dias.length - 1][0] !== p.dia) dias.push([p.dia, []]); dias[dias.length - 1][1].push(p); }
  return (
    <div className="cm-p">
      {r.hechos.length ? <p className="nc-p">{r.hechos.slice(0, 6).map((h) => (h.que === 'compitio' ? 'Compitió' : 'Se verificó') + ' el ' + A.corto(h.dia)).join(' · ')}</p> : null}
      {dias.map(([d, xs]) => (
        <div key={d}><h5>{A.corto(d)}</h5><ol>{xs.map((p, i) => <li key={i}><time>{hora(p.t)}</time><span>{nombrePaso(p.que, A)}{p.lu ? <small> en {p.lu}</small> : null}</span></li>)}</ol></div>
      ))}
      {!dias.length ? <p className="nc-p">Sin pasos todavía: se guardan en orden desde el 25/12.{r.dias.length ? ' Antes: ' + [...new Set(r.dias.map((x) => A.nombreAccion(x.que)))].slice(0, 12).join(', ') + '.' : ''}</p> : null}
    </div>
  );
}
